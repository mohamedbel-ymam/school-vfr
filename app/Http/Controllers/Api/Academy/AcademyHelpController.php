<?php

namespace App\Http\Controllers\Api\Academy;

use App\Http\Controllers\Controller;
use App\Models\AcademyHelpAccess;
use App\Models\AcademyHelpResource;
use App\Models\AcademySession;
use App\Models\AcademySessionTask;
use App\Services\Academy\AcademyHelpService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AcademyHelpController extends Controller
{
    public function __construct(
        protected AcademyHelpService $helpService
    ) {}

    /**
     * Teacher: 1-click toggle to open/close Debug Center (session) or Task Hints (task)
     * for a degree, group, or individual student.
     * POST /api/academy/help-access/toggle
     */
    public function toggleAccess(Request $request): JsonResponse
    {
        $data = $request->validate([
            'scope_type'              => ['required', 'string', Rule::in(AcademyHelpAccess::SCOPES)],
            'degree_id'               => ['nullable', 'integer', 'exists:degrees,id'],
            'group_id'                => ['nullable', 'integer', 'exists:groups,id'],
            'student_id'              => ['nullable', 'integer', 'exists:users,id'],
            'target_id'               => ['nullable', 'integer', 'min:1'],
            'academy_session_id'      => ['nullable', 'integer', 'exists:academy_sessions,id'],
            'academy_session_task_id' => ['nullable', 'integer', 'exists:academy_session_tasks,id'],
            'is_open'                 => ['required', 'boolean'],
        ]);

        $scope = $data['scope_type'];
        $targetId = match ($scope) {
            AcademyHelpAccess::SCOPE_DEGREE  => (int) ($data['degree_id'] ?? $data['target_id'] ?? 0),
            AcademyHelpAccess::SCOPE_GROUP   => (int) ($data['group_id'] ?? $data['target_id'] ?? 0),
            AcademyHelpAccess::SCOPE_STUDENT => (int) ($data['student_id'] ?? $data['target_id'] ?? 0),
        };

        if ($targetId <= 0) {
            throw ValidationException::withMessages([
                'target_id' => ['Veuillez préciser la classe, le groupe ou l\'élève ciblé.'],
            ]);
        }

        $record = $this->helpService->toggleAccess(
            $scope,
            $targetId,
            isset($data['academy_session_id']) ? (int) $data['academy_session_id'] : null,
            isset($data['academy_session_task_id']) ? (int) $data['academy_session_task_id'] : null,
            (bool) $data['is_open'],
            $request->user()
        );

        $what = $record->academy_session_task_id ? 'Indices de la tâche' : 'Centre de Débogage';
        $state = $record->is_open ? 'ouverts' : 'verrouillés';

        return response()->json([
            'message' => "{$what} {$state} avec succès.",
            'data'    => $record,
        ]);
    }

    /**
     * Student atomic XP unlock endpoint: POST /api/academy/help/{resource}/unlock
     */
    public function unlock(Request $request, AcademyHelpResource $resource): JsonResponse
    {
        $result = $this->helpService->unlockForStudent($request->user(), $resource);

        $message = $result['already_unlocked']
            ? "Cette ressource d'aide était déjà débloquée."
            : "Aide débloquée ! -{$result['xp_spent']} XP (solde : {$result['academy_xp_points']} XP).";

        return response()->json([
            'message' => $message,
            'data'    => $result,
        ]);
    }

    /**
     * Teacher: list all help resources (debug guides + task hints) for a session with full content.
     */
    public function indexForSession(AcademySession $session): JsonResponse
    {
        $debugGuides = $session->debugGuides()->get();
        $sessionDocs = $session->sessionDocs()->get();

        $taskIds = $session->tasks()->pluck('id')->all();
        $taskHints = empty($taskIds)
            ? collect()
            : AcademyHelpResource::query()
                ->where('type', AcademyHelpResource::TYPE_TASK_HINT)
                ->whereIn('academy_session_task_id', $taskIds)
                ->orderBy('academy_session_task_id')
                ->orderBy('level')
                ->orderBy('order_index')
                ->orderBy('id')
                ->get();

        return response()->json([
            'debug_guides' => $debugGuides,
            'session_docs' => $sessionDocs,
            'task_hints'   => $taskHints,
        ]);
    }

    /**
     * Teacher: create a debug_guide, session_doc (on a session) or task_hint (on a task).
     */
    public function store(Request $request): JsonResponse
    {
        $data = $this->validateResource($request, false);

        $sessionId = $data['academy_session_id'] ?? null;
        $taskId    = $data['academy_session_task_id'] ?? null;

        if (in_array($data['type'], [AcademyHelpResource::TYPE_DEBUG_GUIDE, AcademyHelpResource::TYPE_SESSION_DOC], true)) {
            if (!$sessionId) {
                throw ValidationException::withMessages([
                    'academy_session_id' => ['Une séance est requise pour cette ressource de séance.'],
                ]);
            }
            $taskId = null;
        } else {
            if (!$taskId) {
                throw ValidationException::withMessages([
                    'academy_session_task_id' => ['Une tâche est requise pour un indice progressif (task_hint).'],
                ]);
            }
            $task = AcademySessionTask::findOrFail((int) $taskId);
            $sessionId = (int) $task->academy_session_id;
        }

        $nextOrder = $data['order_index'] ?? ((int) AcademyHelpResource::query()
            ->when($taskId, fn ($q) => $q->where('academy_session_task_id', $taskId))
            ->when(!$taskId && $sessionId, fn ($q) => $q->where('academy_session_id', $sessionId)->where('type', $data['type']))
            ->max('order_index') + 1);

        $resource = AcademyHelpResource::create([
            'academy_session_id'      => $sessionId,
            'academy_session_task_id' => $taskId,
            'type'                    => $data['type'],
            'level'                   => (int) ($data['level'] ?? 1),
            'title'                   => trim($data['title']),
            'content'                 => trim($data['content']),
            'xp_cost'                 => (int) ($data['xp_cost'] ?? ($data['type'] === AcademyHelpResource::TYPE_SESSION_DOC ? 15 : 10)),
            'order_index'             => (int) $nextOrder,
        ]);

        $msg = match ($resource->type) {
            AcademyHelpResource::TYPE_SESSION_DOC => 'Fiche de documentation (XP) ajoutée à la séance.',
            AcademyHelpResource::TYPE_DEBUG_GUIDE => 'Guide de débogage ajouté à la séance.',
            default                               => 'Indice progressif ajouté à la tâche.',
        };

        return response()->json([
            'message' => $msg,
            'data'    => $resource,
        ], 201);
    }

    /**
     * Teacher: update an existing help resource.
     */
    public function update(Request $request, AcademyHelpResource $resource): JsonResponse
    {
        $data = $this->validateResource($request, true);

        if (isset($data['title'])) {
            $data['title'] = trim($data['title']);
        }
        if (isset($data['content'])) {
            $data['content'] = trim($data['content']);
        }

        $resource->update($data);

        return response()->json([
            'message' => "Ressource d'aide mise à jour.",
            'data'    => $resource->fresh(),
        ]);
    }

    /**
     * Teacher: delete an existing help resource.
     */
    public function destroy(AcademyHelpResource $resource): JsonResponse
    {
        $resource->delete();

        return response()->json([
            'message' => "Ressource d'aide supprimée.",
        ]);
    }

    protected function validateResource(Request $request, bool $isUpdate): array
    {
        $req = $isUpdate ? ['sometimes', 'required'] : ['required'];

        return $request->validate([
            'academy_session_id'      => ['nullable', 'integer', 'exists:academy_sessions,id'],
            'academy_session_task_id' => ['nullable', 'integer', 'exists:academy_session_tasks,id'],
            'type'                    => [...$req, 'string', Rule::in(AcademyHelpResource::TYPES)],
            'level'                   => ['nullable', 'integer', 'min:1', 'max:10'],
            'title'                   => [...$req, 'string', 'max:200'],
            'content'                 => [...$req, 'string', 'max:30000'],
            'xp_cost'                 => [...$req, 'integer', 'min:0', 'max:1000'],
            'order_index'             => ['nullable', 'integer', 'min:1', 'max:1000'],
        ]);
    }
}
