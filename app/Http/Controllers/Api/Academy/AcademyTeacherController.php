<?php

namespace App\Http\Controllers\Api\Academy;

use App\Http\Controllers\Controller;
use App\Models\AcademySession;
use App\Models\AcademySessionTask;
use App\Models\AcademyTaskSubmission;
use App\Models\AcademyTrack;
use App\Models\AcademyXpPenalty;
use App\Models\Degree;
use App\Models\Group;
use App\Models\User;
use App\Services\Academy\AcademyAccessService;
use App\Services\Academy\AcademyGamificationService;
use App\Services\Academy\AcademyLeaderboardService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class AcademyTeacherController extends Controller
{
    public function __construct(
        protected AcademyAccessService $accessService,
        protected AcademyGamificationService $gamification,
        protected AcademyLeaderboardService $leaderboardService
    ) {}

    /**
     * Complete Academy XP leaderboards (Groups, Classes/Degrees, and All Students).
     */
    public function leaderboard(Request $request): JsonResponse
    {
        $degreeId = $request->integer('degree_id') ?: null;
        $groupId  = $request->integer('group_id') ?: null;

        return response()->json(
            $this->leaderboardService->build($degreeId, $groupId)
        );
    }

    /**
     * Context for the Teacher Academy Control Dashboard:
     * tracks, degrees, groups, and count of approved Informatique students.
     */
    public function context(Request $request): JsonResponse
    {
        $tracks = AcademyTrack::query()
            ->withCount('sessions')
            ->orderBy('order_index')
            ->orderBy('id')
            ->get();

        $degrees = Degree::query()
            ->orderBy('name')
            ->get(['id', 'name', 'slug']);

        $eligibleStudents = $this->accessService->eligibleStudentsQuery()
            ->with('groups:id')
            ->get(['id', 'degree_id', 'group_id']);

        $eligibleByDegree = [];
        $eligibleByGroup  = [];
        foreach ($eligibleStudents as $st) {
            if ($st->degree_id) {
                $eligibleByDegree[$st->degree_id] = ($eligibleByDegree[$st->degree_id] ?? 0) + 1;
            }
            $gIds = collect([$st->group_id])->merge($st->groups->pluck('id'))->filter()->unique();
            foreach ($gIds as $gid) {
                $eligibleByGroup[$gid] = ($eligibleByGroup[$gid] ?? 0) + 1;
            }
        }

        $groups = Group::query()
            ->with('degree:id,name,slug')
            ->orderBy('degree_id')
            ->orderBy('name')
            ->get(['id', 'degree_id', 'name', 'slug', 'max_capacity'])
            ->map(fn (Group $g) => [
                'id'                      => $g->id,
                'degree_id'               => $g->degree_id,
                'degree_name'             => $g->degree?->name,
                'name'                    => $g->name,
                'slug'                    => $g->slug,
                'max_capacity'            => (int) ($g->max_capacity ?: 12),
                'eligible_students_count' => $eligibleByGroup[$g->id] ?? 0,
            ])
            ->values();

        $degreesPayload = $degrees->map(fn (Degree $d) => [
            'id'                      => $d->id,
            'name'                    => $d->name,
            'slug'                    => $d->slug,
            'eligible_students_count' => $eligibleByDegree[$d->id] ?? 0,
        ])->values();

        return response()->json([
            'tracks'                  => $tracks,
            'degrees'                 => $degreesPayload,
            'groups'                  => $groups,
            'total_eligible_students' => $eligibleStudents->count(),
        ]);
    }

    /* =====================================================================
     * TRACKS CRUD
     * ===================================================================== */

    public function listTracks(): JsonResponse
    {
        $tracks = AcademyTrack::query()
            ->withCount('sessions')
            ->orderBy('order_index')
            ->orderBy('id')
            ->get();

        return response()->json(['data' => $tracks]);
    }

    public function storeTrack(Request $request): JsonResponse
    {
        $data = $request->validate([
            'title'       => ['required', 'string', 'max:160'],
            'slug'        => ['nullable', 'string', 'max:160'],
            'description' => ['nullable', 'string', 'max:2000'],
            'language'    => ['required', 'string', 'in:python,html_css,javascript,general'],
            'icon'        => ['nullable', 'string', 'max:64'],
            'color'       => ['nullable', 'string', 'max:32'],
            'order_index' => ['nullable', 'integer', 'min:0', 'max:1000'],
            'is_active'   => ['nullable', 'boolean'],
        ]);

        $baseSlug = Str::slug($data['slug'] ?? $data['title']) ?: ('parcours-' . Str::random(6));
        $slug = $baseSlug;
        $i = 1;
        while (AcademyTrack::where('slug', $slug)->exists()) {
            $slug = $baseSlug . '-' . (++$i);
        }

        $track = AcademyTrack::create([
            'title'       => trim($data['title']),
            'slug'        => $slug,
            'description' => $data['description'] ?? null,
            'language'    => $data['language'],
            'icon'        => $data['icon'] ?? null,
            'color'       => $data['color'] ?? 'indigo',
            'order_index' => $data['order_index'] ?? ((int) AcademyTrack::max('order_index') + 1),
            'is_active'   => $data['is_active'] ?? true,
            'created_by'  => $request->user()->id,
        ]);

        return response()->json([
            'message' => 'Parcours créé avec succès.',
            'data'    => $track->loadCount('sessions'),
        ], 201);
    }

    public function updateTrack(Request $request, AcademyTrack $track): JsonResponse
    {
        $data = $request->validate([
            'title'       => ['sometimes', 'required', 'string', 'max:160'],
            'description' => ['nullable', 'string', 'max:2000'],
            'language'    => ['sometimes', 'required', 'string', 'in:python,html_css,javascript,general'],
            'icon'        => ['nullable', 'string', 'max:64'],
            'color'       => ['nullable', 'string', 'max:32'],
            'order_index' => ['nullable', 'integer', 'min:0', 'max:1000'],
            'is_active'   => ['nullable', 'boolean'],
        ]);

        $track->update($data);

        return response()->json([
            'message' => 'Parcours mis à jour.',
            'data'    => $track->fresh()->loadCount('sessions'),
        ]);
    }

    public function destroyTrack(AcademyTrack $track): JsonResponse
    {
        $track->delete();

        return response()->json(['message' => 'Parcours supprimé.']);
    }

    /* =====================================================================
     * CONTROL MATRIX (TRACK x DEGREE/GROUP + ELIGIBLE INFORMATIQUE STUDENTS)
     * ===================================================================== */

    public function matrix(Request $request, AcademyTrack $track): JsonResponse
    {
        $degreeId = $request->filled('degree_id') ? $request->integer('degree_id') : null;
        $groupId  = $request->filled('group_id') ? $request->integer('group_id') : null;

        return response()->json(
            $this->accessService->buildControlMatrix($track, $degreeId, $groupId)
        );
    }

    /* =====================================================================
     * SESSIONS CRUD
     * ===================================================================== */

    public function storeSession(Request $request, AcademyTrack $track): JsonResponse
    {
        $data = $this->validateSessionPayload($request);

        $baseSlug = Str::slug($data['slug'] ?? $data['title']) ?: ('seance-' . Str::random(6));
        $slug = $baseSlug;
        $i = 1;
        while ($track->sessions()->where('slug', $slug)->exists()) {
            $slug = $baseSlug . '-' . (++$i);
        }

        $nextOrder = ((int) $track->sessions()->max('order_index')) + 1;

        $session = $track->sessions()->create([
            'title'            => trim($data['title']),
            'slug'             => $slug,
            'order_index'      => $data['order_index'] ?? $nextOrder,
            'duration_minutes' => $data['duration_minutes'] ?? 90,
            'logic_riddle'     => $data['logic_riddle'] ?? null,
            'teacher_guide'    => $data['teacher_guide'] ?? null,
            'student_memo'     => $data['student_memo'] ?? null,
            'is_published'     => $data['is_published'] ?? true,
        ]);

        return response()->json([
            'message' => 'Séance créée avec succès.',
            'data'    => $session->load('tasks'),
        ], 201);
    }

    public function updateSession(Request $request, AcademySession $session): JsonResponse
    {
        $data = $this->validateSessionPayload($request, true);
        $session->update($data);

        return response()->json([
            'message' => 'Séance mise à jour.',
            'data'    => $session->fresh()->load('tasks'),
        ]);
    }

    public function destroySession(AcademySession $session): JsonResponse
    {
        $session->delete();

        return response()->json(['message' => 'Séance supprimée.']);
    }

    /* =====================================================================
     * TASKS CRUD (UNLIMITED: essentiel / avance / boss)
     * ===================================================================== */

    public function storeTask(Request $request, AcademySession $session): JsonResponse
    {
        $data = $request->validate([
            'title'        => ['required', 'string', 'max:200'],
            'description'  => ['required', 'string', 'max:10000'],
            'tier'         => ['required', 'string', Rule::in(AcademySessionTask::TIERS)],
            'xp_reward'    => ['required', 'integer', 'min:5', 'max:1000'],
            'order_index'  => ['nullable', 'integer', 'min:1', 'max:1000'],
            'starter_hint' => ['nullable', 'string', 'max:2000'],
            'is_active'    => ['nullable', 'boolean'],
        ]);

        $nextOrder = ((int) $session->tasks()->max('order_index')) + 1;

        $task = $session->tasks()->create([
            'title'        => trim($data['title']),
            'description'  => trim($data['description']),
            'tier'         => $data['tier'],
            'xp_reward'    => (int) $data['xp_reward'],
            'order_index'  => $data['order_index'] ?? $nextOrder,
            'starter_hint' => $data['starter_hint'] ?? null,
            'is_active'    => $data['is_active'] ?? true,
        ]);

        return response()->json([
            'message' => 'Tâche ajoutée à la séance.',
            'data'    => $task,
        ], 201);
    }

    public function updateTask(Request $request, AcademySessionTask $task): JsonResponse
    {
        $data = $request->validate([
            'title'        => ['sometimes', 'required', 'string', 'max:200'],
            'description'  => ['sometimes', 'required', 'string', 'max:10000'],
            'tier'         => ['sometimes', 'required', 'string', Rule::in(AcademySessionTask::TIERS)],
            'xp_reward'    => ['sometimes', 'required', 'integer', 'min:5', 'max:1000'],
            'order_index'  => ['nullable', 'integer', 'min:1', 'max:1000'],
            'starter_hint' => ['nullable', 'string', 'max:2000'],
            'is_active'    => ['nullable', 'boolean'],
        ]);

        $task->update($data);

        return response()->json([
            'message' => 'Tâche mise à jour.',
            'data'    => $task->fresh(),
        ]);
    }

    public function destroyTask(AcademySessionTask $task): JsonResponse
    {
        $task->delete();

        return response()->json(['message' => 'Tâche supprimée.']);
    }

    /* =====================================================================
     * ACCESS CONTROL (LOCK / UNLOCK BY DEGREE, GROUP, OR INDIVIDUAL STUDENT)
     * ===================================================================== */

    public function setSessionAccess(Request $request, AcademySession $session): JsonResponse
    {
        $data = $request->validate([
            'scope_type' => ['required', 'string', 'in:degree,group'],
            'target_id'  => ['required', 'integer', 'min:1'],
            'status'     => ['required', 'string', 'in:unlocked,locked'],
        ]);

        $rule = $this->accessService->setScopeAccess(
            $session,
            $data['scope_type'],
            (int) $data['target_id'],
            $data['status'],
            $request->user()
        );

        $verb = $rule->status === 'unlocked' ? 'déverrouillée' : 'verrouillée';

        return response()->json([
            'message' => "Séance {$verb} avec succès.",
            'data'    => $rule,
        ]);
    }

    public function setStudentSessionAccess(Request $request, User $student): JsonResponse
    {
        $data = $request->validate([
            'session_id' => ['required', 'integer', 'exists:academy_sessions,id'],
            'status'     => ['required', 'string', 'in:unlocked,locked,inherit'],
        ]);

        $session = AcademySession::findOrFail((int) $data['session_id']);

        $rule = $this->accessService->setStudentOverride(
            $session,
            $student,
            $data['status'] === 'inherit' ? null : $data['status'],
            $request->user()
        );

        $msg = match ($data['status']) {
            'unlocked' => "Séance déverrouillée individuellement pour {$student->full_name}.",
            'locked'   => "Séance verrouillée individuellement pour {$student->full_name}.",
            default    => "Override individuel réinitialisé (hérite du groupe/classe) pour {$student->full_name}.",
        };

        return response()->json([
            'message' => $msg,
            'data'    => $rule,
            'resolved' => $this->accessService->resolveSessionAccessForStudent($student, $session->id),
        ]);
    }

    public function toggleStudentRestriction(Request $request, User $student): JsonResponse
    {
        $data = $request->validate([
            'restricted' => ['required', 'boolean'],
        ]);

        $updated = $this->accessService->setStudentGlobalRestriction($student, (bool) $data['restricted']);

        return response()->json([
            'message' => $updated->academy_restricted
                ? "Espace Académie restreint pour {$updated->full_name}."
                : "Accès à l'espace Académie rétabli pour {$updated->full_name}.",
            'data' => [
                'student_id'         => $updated->id,
                'academy_restricted' => (bool) $updated->academy_restricted,
            ],
        ]);
    }

    /**
     * Teacher fraud sanction on a student: deducts 2x base_xp (negative XP balance allowed!).
     */
    public function applyFraudPenalty(Request $request, User $student): JsonResponse
    {
        if (!$this->accessService->isEligibleStudent($student)) {
            return response()->json([
                'message' => "Cet utilisateur n'est pas un élève validé de l'espace informatique.",
            ], 422);
        }

        $data = $request->validate([
            'base_xp'                 => ['required', 'integer', 'min:5', 'max:1000'],
            'reason'                  => ['required', 'string', 'min:3', 'max:500'],
            'academy_session_task_id' => ['nullable', 'integer', 'exists:academy_session_tasks,id'],
        ]);

        $result = $this->gamification->applyStudentFraudPenalty(
            $student,
            $request->user(),
            (int) $data['base_xp'],
            $data['reason'],
            isset($data['academy_session_task_id']) ? (int) $data['academy_session_task_id'] : null
        );

        return response()->json([
            'message' => "Fraude enregistrée pour {$student->full_name} : -{$result['penalty_xp']} XP (×2). Nouveau solde : {$result['academy_xp_points']} XP.",
            'data'    => $result,
        ], 201);
    }

    /**
     * List fraud XP penalties recorded for a specific student.
     */
    public function studentPenalties(User $student): JsonResponse
    {
        $penalties = AcademyXpPenalty::query()
            ->where('student_id', $student->id)
            ->with(['teacher:id,firstname,lastname', 'task:id,title'])
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->limit(25)
            ->get()
            ->map(fn (AcademyXpPenalty $p) => [
                'id'           => $p->id,
                'base_xp'      => (int) $p->base_xp,
                'penalty_xp'   => (int) $p->penalty_xp,
                'reason'       => $p->reason,
                'task_title'   => $p->task?->title,
                'teacher_name' => $p->teacher ? trim("{$p->teacher->firstname} {$p->teacher->lastname}") : 'Professeur',
                'created_at'   => optional($p->created_at)->toIso8601String(),
            ])
            ->values();

        return response()->json([
            'student_xp' => (int) $student->academy_xp_points,
            'penalties'  => $penalties,
            'data'       => $penalties,
        ]);
    }

    /**
     * Central Teacher Frauds & Penalties Center:
     * Lists ALL active fraud penalties across all students (even after a task was resubmitted/validated),
     * plus any orphan fraud-flagged submissions and any students still at negative XP.
     */
    public function listAllPenalties(Request $request): JsonResponse
    {
        $degreeId = $request->filled('degree_id') ? (int) $request->query('degree_id') : null;
        $groupId  = $request->filled('group_id') ? (int) $request->query('group_id') : null;
        $search   = trim((string) $request->query('search', ''));

        $studentFilter = function ($q) use ($degreeId, $groupId, $search) {
            if ($degreeId) {
                $q->where('degree_id', $degreeId);
            }
            if ($groupId) {
                $q->where(function ($gq) use ($groupId) {
                    $gq->where('group_id', $groupId)
                        ->orWhereHas('groups', fn ($g) => $g->where('groups.id', $groupId));
                });
            }
            if ($search !== '') {
                $like = '%' . addcslashes($search, '%_\\') . '%';
                $q->where(function ($sq) use ($like) {
                    $sq->where('firstname', 'like', $like)
                        ->orWhere('lastname', 'like', $like)
                        ->orWhere('email', 'like', $like);
                });
            }
        };

        $penaltiesQuery = AcademyXpPenalty::query()
            ->with([
                'student:id,firstname,lastname,email,degree_id,group_id,academy_xp_points',
                'student.degree:id,name',
                'student.groups:id,name',
                'teacher:id,firstname,lastname',
                'task:id,academy_session_id,title',
                'task.session:id,title',
            ])
            ->orderByDesc('created_at')
            ->orderByDesc('id');

        if ($degreeId || $groupId) {
            $penaltiesQuery->whereHas('student', function ($q) use ($degreeId, $groupId) {
                if ($degreeId) {
                    $q->where('degree_id', $degreeId);
                }
                if ($groupId) {
                    $q->where(function ($gq) use ($groupId) {
                        $gq->where('group_id', $groupId)
                            ->orWhereHas('groups', fn ($g) => $g->where('groups.id', $groupId));
                    });
                }
            });
        }

        if ($search !== '') {
            $like = '%' . addcslashes($search, '%_\\') . '%';
            $penaltiesQuery->where(function ($q) use ($like) {
                $q->where('reason', 'like', $like)
                    ->orWhereHas('student', function ($sq) use ($like) {
                        $sq->where('firstname', 'like', $like)
                            ->orWhere('lastname', 'like', $like)
                            ->orWhere('email', 'like', $like);
                    });
            });
        }

        $penaltiesCollection = $penaltiesQuery->get();
        $linkedSubmissionIds = $penaltiesCollection
            ->pluck('academy_task_submission_id')
            ->filter()
            ->map(fn ($id) => (int) $id)
            ->unique()
            ->all();

        $penalties = $penaltiesCollection->map(function (AcademyXpPenalty $p) {
            $st = $p->student;
            $groupName = $st?->groups?->firstWhere('id', $st->group_id)?->name
                ?? $st?->groups?->first()?->name;

            return [
                'id'            => $p->id,
                'student_id'    => $p->student_id,
                'student_name'  => $st ? trim("{$st->firstname} {$st->lastname}") : "Élève #{$p->student_id}",
                'student_email' => $st?->email,
                'student_xp'    => (int) ($st?->academy_xp_points ?? 0),
                'degree_name'   => $st?->degree?->name,
                'group_name'    => $groupName,
                'base_xp'       => (int) $p->base_xp,
                'penalty_xp'    => (int) $p->penalty_xp,
                'reason'        => $p->reason,
                'task_title'    => $p->task?->title,
                'session_title' => $p->task?->session?->title,
                'submission_id' => $p->academy_task_submission_id,
                'teacher_name'  => $p->teacher ? trim("{$p->teacher->firstname} {$p->teacher->lastname}") : 'Professeur',
                'created_at'    => optional($p->created_at)->toIso8601String(),
            ];
        })->values();

        // Surface any fraud-flagged submission that has no matching AcademyXpPenalty row
        $orphanQuery = AcademyTaskSubmission::query()
            ->where(function ($q) {
                $q->where('is_fraud', true)->orWhere('fraud_penalty_xp', '>', 0);
            })
            ->when(!empty($linkedSubmissionIds), fn ($q) => $q->whereNotIn('id', $linkedSubmissionIds))
            ->with([
                'student:id,firstname,lastname,email,degree_id,group_id,academy_xp_points',
                'student.degree:id,name',
                'student.groups:id,name',
                'task:id,academy_session_id,title',
                'task.session:id,title',
            ])
            ->orderByDesc('reviewed_at');

        if ($degreeId || $groupId || $search !== '') {
            $orphanQuery->whereHas('student', $studentFilter);
        }

        $orphanSubmissions = $orphanQuery->get()->map(function (AcademyTaskSubmission $sub) {
            $st = $sub->student;
            $groupName = $st?->groups?->firstWhere('id', $st->group_id)?->name
                ?? $st?->groups?->first()?->name;

            return [
                'id'               => $sub->id,
                'student_id'       => $sub->student_id,
                'student_name'     => $st ? trim("{$st->firstname} {$st->lastname}") : "Élève #{$sub->student_id}",
                'student_email'    => $st?->email,
                'student_xp'       => (int) ($st?->academy_xp_points ?? 0),
                'degree_name'      => $st?->degree?->name,
                'group_name'       => $groupName,
                'fraud_penalty_xp' => (int) ($sub->fraud_penalty_xp ?? 0),
                'reason'           => $sub->teacher_feedback ?: 'Fraude signalée sur soumission',
                'task_title'       => $sub->task?->title,
                'session_title'    => $sub->task?->session?->title,
                'reviewed_at'      => optional($sub->reviewed_at)->toIso8601String(),
            ];
        })->values();

        // List any students whose XP balance is currently negative (rescue tool)
        $negQuery = User::query()
            ->where('academy_xp_points', '<', 0)
            ->where(function ($q) {
                $q->where('role', 'student')
                    ->orWhereHas('roles', fn ($rq) => $rq->where('name', 'student'));
            })
            ->with(['degree:id,name', 'groups:id,name'])
            ->orderBy('academy_xp_points');

        if ($degreeId || $groupId || $search !== '') {
            $studentFilter($negQuery);
        }

        $negativeStudents = $negQuery->get()->map(function (User $st) use ($penaltiesCollection) {
            $groupName = $st->groups?->firstWhere('id', $st->group_id)?->name
                ?? $st->groups?->first()?->name;
            $activeCount = $penaltiesCollection->where('student_id', $st->id)->count();

            return [
                'student_id'             => $st->id,
                'student_name'           => trim("{$st->firstname} {$st->lastname}"),
                'student_email'          => $st->email,
                'student_xp'             => (int) $st->academy_xp_points,
                'degree_name'            => $st->degree?->name,
                'group_name'             => $groupName,
                'active_penalties_count' => $activeCount,
            ];
        })->values();

        $affectedIds = $penalties->pluck('student_id')
            ->merge($orphanSubmissions->pluck('student_id'))
            ->unique()
            ->count();

        return response()->json([
            'summary' => [
                'active_penalties_count'  => $penalties->count() + $orphanSubmissions->count(),
                'total_xp_deducted'       => (int) $penalties->sum('penalty_xp') + (int) $orphanSubmissions->sum('fraud_penalty_xp'),
                'affected_students_count' => $affectedIds,
                'negative_balance_count'  => $negativeStudents->count(),
            ],
            'penalties'                 => $penalties,
            'orphan_fraud_submissions'  => $orphanSubmissions,
            'negative_balance_students' => $negativeStudents,
        ]);
    }

    /**
     * Teacher lifts / revokes a previously recorded fraud penalty and refunds the student's XP.
     */
    public function revokeFraudPenalty(Request $request, AcademyXpPenalty $penalty): JsonResponse
    {
        $studentName = $penalty->student?->full_name ?? 'l\'élève';
        $result = $this->gamification->revokeFraudPenalty($penalty, $request->user());

        return response()->json([
            'message' => "Fraude levée pour {$studentName} : +{$result['refunded_xp']} XP restitués. Nouveau solde : {$result['academy_xp_points']} XP.",
            'data'    => $result,
        ]);
    }

    /**
     * Teacher rescue action: restore a negative XP balance back to 0 XP.
     */
    public function resetStudentNegativeXp(User $student): JsonResponse
    {
        $result = $this->gamification->resetNegativeXpBalance($student);

        return response()->json([
            'message' => $result['restored_xp'] > 0
                ? "Solde XP de {$student->full_name} rétabli à 0 XP (+{$result['restored_xp']} XP)."
                : "Le solde de {$student->full_name} est déjà positif ou nul ({$result['academy_xp_points']} XP).",
            'data'    => $result,
        ]);
    }

    protected function validateSessionPayload(Request $request, bool $isUpdate = false): array
    {
        $req = $isUpdate ? ['sometimes', 'required'] : ['required'];

        return $request->validate([
            'title'                        => [...$req, 'string', 'max:200'],
            'slug'                         => ['nullable', 'string', 'max:180'],
            'order_index'                  => ['nullable', 'integer', 'min:1', 'max:1000'],
            'duration_minutes'             => ['nullable', 'integer', 'min:15', 'max:240'],
            'is_published'                 => ['nullable', 'boolean'],
            'student_memo'                 => ['nullable', 'string', 'max:50000'],

            'logic_riddle'                    => ['nullable', 'array'],
            'logic_riddle.title'              => ['nullable', 'string', 'max:200'],
            'logic_riddle.question'           => ['nullable', 'string', 'max:5000'],
            'logic_riddle.prompt'             => ['nullable', 'string', 'max:5000'],
            'logic_riddle.hint'               => ['nullable', 'string', 'max:500'],
            'logic_riddle.hints'              => ['nullable', 'array', 'max:5'],
            'logic_riddle.hints.*'            => ['string', 'max:500'],
            'logic_riddle.accepted_answers'   => ['nullable', 'array', 'max:20'],
            'logic_riddle.accepted_answers.*' => ['string', 'max:200'],
            'logic_riddle.explanation'        => ['nullable', 'string', 'max:3000'],
            'logic_riddle.case_sensitive'     => ['nullable', 'boolean'],
            'logic_riddle.xp_reward'          => ['nullable', 'integer', 'min:5', 'max:500'],
            'logic_riddle.duration_seconds'   => ['nullable', 'integer', 'min:60', 'max:1800'],

            'teacher_guide'                   => ['nullable', 'array'],
            'teacher_guide.duration_minutes'  => ['nullable', 'integer', 'min:5', 'max:60'],
            'teacher_guide.markdown'          => ['nullable', 'string', 'max:30000'],
            'teacher_guide.live_demo_code'    => ['nullable', 'string', 'max:20000'],
            'teacher_guide.live_code_example' => ['nullable', 'string', 'max:20000'],
            'teacher_guide.common_pitfalls'   => ['nullable', 'array', 'max:20'],
            'teacher_guide.common_pitfalls.*' => ['string', 'max:500'],
            'teacher_guide.steps'             => ['nullable', 'array', 'max:15'],
        ]);
    }
}
