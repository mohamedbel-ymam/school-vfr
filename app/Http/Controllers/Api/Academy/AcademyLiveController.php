<?php

namespace App\Http\Controllers\Api\Academy;

use App\Http\Controllers\Controller;
use App\Models\AcademySession;
use App\Models\AcademySessionAccess;
use App\Models\AcademyTaskSubmission;
use App\Models\Degree;
use App\Models\Group;
use App\Services\Academy\AcademyAccessService;
use App\Services\Academy\AcademyGamificationService;
use App\Services\Academy\AcademyHelpService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AcademyLiveController extends Controller
{
    public function __construct(
        protected AcademyAccessService $accessService,
        protected AcademyGamificationService $gamification,
        protected AcademyHelpService $helpService
    ) {}

    /**
     * Teacher "Mode Séance" live endpoint:
     * - Full private 15-min teacher_guide + live_demo_code + common_pitfalls
     * - Full logic_riddle (including answer & explanation for teacher) + live Top 3 podium
     * - Real-time Validation Queue (pending_review + recent reviewed submissions)
     * - Quick lock/unlock status for the chosen class/group
     */
    public function live(Request $request, AcademySession $session): JsonResponse
    {
        $session->load([
            'track:id,title,slug,language,color',
            'debugGuides',
            'tasks' => fn ($q) => $q->withCount('hints')->orderBy('order_index')->orderBy('id'),
            'accessRules',
        ]);

        $degreeId = $request->filled('degree_id') ? $request->integer('degree_id') : null;
        $groupId  = $request->filled('group_id') ? $request->integer('group_id') : null;

        if ($groupId && !$degreeId) {
            $group = Group::find($groupId);
            $degreeId = $group?->degree_id ? (int) $group->degree_id : null;
        }

        // Eligible Informatique students in scope
        $eligibleIds = $this->accessService
            ->eligibleStudentsQuery($degreeId, $groupId)
            ->pluck('users.id')
            ->map(fn ($id) => (int) $id)
            ->all();

        // Filter scope when degree or group is selected
        $filterIds = ($degreeId || $groupId) ? $eligibleIds : null;

        $podium = $this->gamification->getRiddlePodium($session->id, $filterIds);

        // Submissions for tasks in this session
        $taskIds = $session->tasks->pluck('id')->all();

        $submissionsQuery = AcademyTaskSubmission::query()
            ->whereIn('academy_task_id', $taskIds)
            ->with([
                'task:id,title,tier,xp_reward,order_index',
                'student:id,firstname,lastname,email,degree_id,group_id,academy_xp_points',
                'student.groups:id,name',
                'reviewer:id,firstname,lastname',
            ])
            ->orderByDesc('submitted_at')
            ->orderByDesc('id');

        if ($filterIds !== null) {
            if (empty($filterIds)) {
                $submissions = collect();
            } else {
                $submissions = $submissionsQuery->whereIn('student_id', $filterIds)->get();
            }
        } else {
            // Even without a degree/group filter, only show approved Informatique students
            $submissions = empty($eligibleIds)
                ? collect()
                : $submissionsQuery->whereIn('student_id', $eligibleIds)->get();
        }

        // Single aggregated SQL query for `hints_used_count` across all submissions (zero N+1)
        $subStudentIds = $submissions->pluck('student_id')->unique()->map(fn ($id) => (int) $id)->all();
        $hintsUsedMap  = $this->helpService->hintsUsedCountsMap($taskIds, $subStudentIds);

        $formatSub = function (AcademyTaskSubmission $sub) use ($hintsUsedMap): array {
            $st = $sub->student;
            $groupName = $st?->groups?->firstWhere('id', $st->group_id)?->name
                ?? $st?->groups?->first()?->name;

            $hintKey = "{$sub->student_id}:{$sub->academy_task_id}";

            return [
                'id'               => $sub->id,
                'academy_task_id'  => $sub->academy_task_id,
                'task_title'       => $sub->task?->title,
                'task_tier'        => $sub->task?->tier,
                'task_xp'          => (int) ($sub->task?->xp_reward ?? 0),
                'student_id'       => $sub->student_id,
                'student_name'     => $st ? trim("{$st->firstname} {$st->lastname}") : "Élève #{$sub->student_id}",
                'student_xp'       => (int) ($st?->academy_xp_points ?? 0),
                'group_name'       => $groupName,
                'status'           => $sub->status,
                'submission_text'  => $sub->submission_text,
                'teacher_feedback' => $sub->teacher_feedback,
                'is_fraud'         => (bool) $sub->is_fraud,
                'fraud_penalty_xp' => (int) ($sub->fraud_penalty_xp ?? 0),
                'xp_awarded'       => (int) $sub->xp_awarded,
                'hints_used_count' => $hintsUsedMap[$hintKey] ?? 0,
                'submitted_at'     => optional($sub->submitted_at)->toIso8601String(),
                'submitted_time'   => optional($sub->submitted_at)->format('H:i:s'),
                'reviewed_at'      => optional($sub->reviewed_at)->toIso8601String(),
                'reviewer_name'    => $sub->reviewer ? trim("{$sub->reviewer->firstname} {$sub->reviewer->lastname}") : null,
            ];
        };

        $pendingQueue = $submissions
            ->where('status', AcademyTaskSubmission::STATUS_PENDING_REVIEW)
            ->sortBy('submitted_at') // FIFO: oldest waiting student first!
            ->values()
            ->map($formatSub)
            ->all();

        $recentReviewed = $submissions
            ->whereIn('status', [AcademyTaskSubmission::STATUS_VALIDATED, AcademyTaskSubmission::STATUS_NEEDS_REVISION])
            ->take(30)
            ->values()
            ->map($formatSub)
            ->all();

        // Scope lock status
        $rules = $session->accessRules;
        $degreeRule = $degreeId
            ? $rules->first(fn ($r) => $r->scope_type === AcademySessionAccess::SCOPE_DEGREE && (int) $r->degree_id === $degreeId)
            : null;
        $groupRule = $groupId
            ? $rules->first(fn ($r) => $r->scope_type === AcademySessionAccess::SCOPE_GROUP && (int) $r->group_id === $groupId)
            : null;

        $scopeStatus = $groupId
            ? ($groupRule?->status ?? $degreeRule?->status ?? AcademySessionAccess::STATUS_LOCKED)
            : ($degreeId ? ($degreeRule?->status ?? AcademySessionAccess::STATUS_LOCKED) : AcademySessionAccess::STATUS_LOCKED);

        // Dropdown lists for quick switching inside Live Mode
        $degrees = Degree::orderBy('name')->get(['id', 'name', 'slug']);
        $groups  = Group::orderBy('degree_id')->orderBy('name')->get(['id', 'degree_id', 'name', 'slug']);

        // Help access state for the current teacher scope (Debug Center + per-task Hints toggles)
        $helpAccessState = $this->helpService->resolveScopeHelpAccess(
            $session->id,
            $taskIds,
            $degreeId,
            $groupId
        );

        $taskHintsCountMap = [];
        foreach ($session->tasks as $t) {
            $taskHintsCountMap[(string) $t->id] = (int) ($t->hints_count ?? 0);
        }

        return response()->json([
            'session' => [
                'id'               => $session->id,
                'track_id'         => $session->track_id,
                'track'            => $session->track,
                'title'            => $session->title,
                'order_index'      => $session->order_index,
                'duration_minutes' => $session->duration_minutes,
                'logic_riddle'     => $session->logic_riddle,
                'teacher_guide'    => $session->teacher_guide,
                'student_memo'     => $session->student_memo,
                'tasks'            => $session->tasks->values(),
                'scope_status'     => $scopeStatus,
            ],
            'help_access' => [
                'debug_center_open'  => $helpAccessState['debug_center_open'],
                'debug_guides_count' => $session->debugGuides->count(),
                'task_hints_open'    => $helpAccessState['task_hints_open'],
                'task_hints_count'   => $taskHintsCountMap,
            ],
            'scope' => [
                'degree_id'               => $degreeId,
                'group_id'                => $groupId,
                'eligible_students_count' => count($eligibleIds),
            ],
            'podium' => [
                'top3'         => array_slice($podium, 0, 3),
                'all_solvers'  => $podium,
                'solved_count' => count($podium),
            ],
            'queue' => [
                'pending_count'   => count($pendingQueue),
                'pending'         => $pendingQueue,
                'recent_reviewed' => $recentReviewed,
            ],
            'degrees' => $degrees,
            'groups'  => $groups,
        ]);
    }

    /**
     * 1-click teacher validation (+immediate XP), send back with comment (5-min cooldown),
     * or fraud sanction (-2x XP, negative balance allowed + 5-min cooldown).
     */
    public function reviewSubmission(Request $request, AcademyTaskSubmission $submission): JsonResponse
    {
        $data = $request->validate([
            'decision' => ['required', 'string', 'in:validate,reject,fraud'],
            'feedback' => ['nullable', 'string', 'max:2000'],
            'base_xp'  => ['nullable', 'integer', 'min:5', 'max:1000'],
        ]);

        if (in_array($data['decision'], ['reject', 'fraud'], true) && trim((string) ($data['feedback'] ?? '')) === '') {
            return response()->json([
                'message' => $data['decision'] === 'fraud'
                    ? 'Veuillez indiquer le motif de la fraude.'
                    : 'Veuillez saisir un court commentaire pour expliquer à l\'élève quoi corriger.',
            ], 422);
        }

        $result = $this->gamification->reviewTaskSubmission(
            $submission,
            $request->user(),
            $data['decision'],
            $data['feedback'] ?? null,
            isset($data['base_xp']) ? (int) $data['base_xp'] : null
        );

        if ($data['decision'] === 'validate') {
            $msg = $result['xp_delta'] > 0
                ? "Tâche validée ! +{$result['xp_delta']} XP attribués à l'élève."
                : 'Tâche déjà validée (XP déjà attribués).';
        } elseif ($data['decision'] === 'fraud') {
            $deducted = abs((int) ($result['xp_delta'] ?? 0));
            $msg = "Fraude signalée ! -{$deducted} XP (×2) retranchés. Nouveau solde : {$result['student_xp']} XP.";
        } else {
            $msg = "Tâche renvoyée à l'élève avec votre commentaire (délai de relecture de 5 min activé).";
        }

        return response()->json([
            'message' => $msg,
            'data'    => $result,
        ]);
    }

    /**
     * 1-click teacher action to lift a fraud sanction from a reviewed submission and restore XP.
     */
    public function liftSubmissionFraud(Request $request, AcademyTaskSubmission $submission): JsonResponse
    {
        if (!$submission->is_fraud && (int) $submission->fraud_penalty_xp === 0) {
            return response()->json([
                'message' => 'Aucune sanction de fraude active sur cette soumission.',
            ], 422);
        }

        $result = $this->gamification->revokeSubmissionFraud($submission, $request->user());

        return response()->json([
            'message' => "Fraude levée ! +{$result['refunded_xp']} XP restitués à l'élève. Nouveau solde : {$result['academy_xp_points']} XP.",
            'data'    => $result,
        ]);
    }
}
