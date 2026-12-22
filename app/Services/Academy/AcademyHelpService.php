<?php

namespace App\Services\Academy;

use App\Models\AcademyHelpAccess;
use App\Models\AcademyHelpResource;
use App\Models\AcademyStudentHelpUnlock;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AcademyHelpService
{
    public function __construct(
        protected AcademyAccessService $accessService,
        protected AcademyGamificationService $gamification
    ) {}

    /**
     * Strict F12 anti-cheat sanitizer for student payloads:
     * NEVER leaks `content` unless the resource is explicitly unlocked by this student.
     *
     * @param  array<int, mixed> $unlockedIdsMap Flipped map [resource_id => true]
     * @return array<string, mixed>
     */
    public function formatForStudent(AcademyHelpResource $resource, array $unlockedIdsMap): array
    {
        $isUnlocked = isset($unlockedIdsMap[(int) $resource->id]);

        return [
            'id'                      => (int) $resource->id,
            'academy_session_id'      => $resource->academy_session_id ? (int) $resource->academy_session_id : null,
            'academy_session_task_id' => $resource->academy_session_task_id ? (int) $resource->academy_session_task_id : null,
            'type'                    => $resource->type,
            'level'                   => (int) $resource->level,
            'title'                   => $resource->title,
            'xp_cost'                 => (int) $resource->xp_cost,
            'order_index'             => (int) $resource->order_index,
            'is_unlocked'             => $isUnlocked,
            'content'                 => $isUnlocked ? $resource->content : null,
        ];
    }

    /**
     * Resolve whether a student can access the Debug Center of a session.
     * Default: FALSE (teacher must explicitly open it for the student/group/degree).
     *
     * @param  array<int>|null $studentGroupIds
     * @param  Collection<int, AcademyHelpAccess>|null $preloadedRules
     */
    public function isDebugCenterOpenForStudent(
        User $student,
        int $sessionId,
        ?array $studentGroupIds = null,
        ?Collection $preloadedRules = null
    ): bool {
        $rules = $preloadedRules ?? AcademyHelpAccess::query()
            ->where('academy_session_id', $sessionId)
            ->whereNull('academy_session_task_id')
            ->get();

        return $this->evaluateHelpAccessRules($student, $rules, $studentGroupIds);
    }

    /**
     * Resolve whether a student can access the progressive hints of a specific task.
     * Default: FALSE (teacher must explicitly open it for the student/group/degree).
     *
     * @param  array<int>|null $studentGroupIds
     * @param  Collection<int, AcademyHelpAccess>|null $preloadedRules
     */
    public function isTaskHintsOpenForStudent(
        User $student,
        int $taskId,
        ?array $studentGroupIds = null,
        ?Collection $preloadedRules = null
    ): bool {
        $rules = $preloadedRules ?? AcademyHelpAccess::query()
            ->where('academy_session_task_id', $taskId)
            ->get();

        return $this->evaluateHelpAccessRules($student, $rules, $studentGroupIds);
    }

    /**
     * Priority hierarchy: student override > group rule > degree rule > default FALSE.
     *
     * @param  Collection<int, AcademyHelpAccess> $rules
     * @param  array<int>|null $studentGroupIds
     */
    protected function evaluateHelpAccessRules(User $student, Collection $rules, ?array $studentGroupIds = null): bool
    {
        if ($rules->isEmpty()) {
            return false;
        }

        // 1. Individual student override
        $studentRule = $rules->first(
            fn (AcademyHelpAccess $r) => $r->scope_type === AcademyHelpAccess::SCOPE_STUDENT
                && (int) $r->student_id === (int) $student->id
        );
        if ($studentRule) {
            return (bool) $studentRule->is_open;
        }

        // 2. Group rule
        $groupIds = $studentGroupIds;
        if ($groupIds === null) {
            $groupIds = collect([$student->group_id])
                ->merge($student->groups()->pluck('groups.id'))
                ->filter()
                ->map(fn ($id) => (int) $id)
                ->unique()
                ->values()
                ->all();
        }

        if (!empty($groupIds)) {
            $groupRules = $rules->filter(
                fn (AcademyHelpAccess $r) => $r->scope_type === AcademyHelpAccess::SCOPE_GROUP
                    && in_array((int) $r->group_id, $groupIds, true)
            );
            if ($groupRules->isNotEmpty()) {
                return $groupRules->contains(fn (AcademyHelpAccess $r) => (bool) $r->is_open);
            }
        }

        // 3. Degree rule
        if ($student->degree_id) {
            $degreeRule = $rules->first(
                fn (AcademyHelpAccess $r) => $r->scope_type === AcademyHelpAccess::SCOPE_DEGREE
                    && (int) $r->degree_id === (int) $student->degree_id
            );
            if ($degreeRule) {
                return (bool) $degreeRule->is_open;
            }
        }

        return false;
    }

    /**
     * Resolve effective help access status for a teacher's selected scope (degree or group)
     * in Mode Séance.
     *
     * @param  array<int, int> $taskIds
     * @return array{debug_center_open: bool, task_hints_open: array<string, bool>}
     */
    public function resolveScopeHelpAccess(int $sessionId, array $taskIds, ?int $degreeId, ?int $groupId): array
    {
        $resolve = function (Collection $rules) use ($degreeId, $groupId): bool {
            if ($groupId) {
                $gRule = $rules->first(
                    fn (AcademyHelpAccess $r) => $r->scope_type === AcademyHelpAccess::SCOPE_GROUP
                        && (int) $r->group_id === $groupId
                );
                if ($gRule) {
                    return (bool) $gRule->is_open;
                }
            }

            if ($degreeId) {
                $dRule = $rules->first(
                    fn (AcademyHelpAccess $r) => $r->scope_type === AcademyHelpAccess::SCOPE_DEGREE
                        && (int) $r->degree_id === $degreeId
                );
                if ($dRule) {
                    return (bool) $dRule->is_open;
                }
            }

            return false;
        };

        $sessionRules = AcademyHelpAccess::query()
            ->where('academy_session_id', $sessionId)
            ->whereNull('academy_session_task_id')
            ->get();

        $taskRulesByTask = empty($taskIds)
            ? collect()
            : AcademyHelpAccess::query()
                ->whereIn('academy_session_task_id', $taskIds)
                ->get()
                ->groupBy('academy_session_task_id');

        $taskOpenMap = [];
        foreach ($taskIds as $tid) {
            $taskOpenMap[(string) $tid] = $resolve($taskRulesByTask->get($tid, collect()));
        }

        return [
            'debug_center_open' => $resolve($sessionRules),
            'task_hints_open'   => $taskOpenMap,
        ];
    }

    /**
     * Teacher toggle for opening/closing a session's Debug Center or a specific task's hints
     * for a degree, group, or individual student.
     */
    public function toggleAccess(
        string $scopeType,
        int $targetId,
        ?int $sessionId,
        ?int $taskId,
        bool $isOpen,
        User $actor
    ): AcademyHelpAccess {
        if (!$sessionId && !$taskId) {
            throw ValidationException::withMessages([
                'target' => ['Précisez academy_session_id (Centre de Débogage) ou academy_session_task_id (Indices de tâche).'],
            ]);
        }

        $match = [
            'scope_type'              => $scopeType,
            'degree_id'               => $scopeType === AcademyHelpAccess::SCOPE_DEGREE ? $targetId : null,
            'group_id'                => $scopeType === AcademyHelpAccess::SCOPE_GROUP ? $targetId : null,
            'student_id'              => $scopeType === AcademyHelpAccess::SCOPE_STUDENT ? $targetId : null,
            'academy_session_id'      => $taskId ? null : $sessionId,
            'academy_session_task_id' => $taskId ?: null,
        ];

        $existing = AcademyHelpAccess::query();
        foreach ($match as $col => $val) {
            if ($val === null) {
                $existing->whereNull($col);
            } else {
                $existing->where($col, $val);
            }
        }

        $record = $existing->first();
        if ($record) {
            $record->update([
                'is_open'    => $isOpen,
                'updated_by' => $actor->id,
            ]);
            return $record->fresh();
        }

        return AcademyHelpAccess::create(array_merge($match, [
            'is_open'    => $isOpen,
            'updated_by' => $actor->id,
        ]));
    }

    /**
     * Return a flipped map [resource_id => true] of all help resources unlocked by $student
     * within the given list of resource IDs.
     *
     * @param  array<int, int> $resourceIds
     * @return array<int, bool>
     */
    public function unlockedMapForStudent(int $studentId, array $resourceIds): array
    {
        if (empty($resourceIds)) {
            return [];
        }

        return AcademyStudentHelpUnlock::query()
            ->where('user_id', $studentId)
            ->whereIn('academy_help_resource_id', $resourceIds)
            ->pluck('academy_help_resource_id')
            ->mapWithKeys(fn ($id) => [(int) $id => true])
            ->all();
    }

    /**
     * Compute `hints_used_count` per (student_id, task_id) in ONE aggregated SQL query (zero N+1)
     * for the Teacher Validation Queue.
     *
     * @param  array<int, int> $taskIds
     * @param  array<int, int> $studentIds
     * @return array<string, int> Keyed by "{student_id}:{task_id}"
     */
    public function hintsUsedCountsMap(array $taskIds, array $studentIds): array
    {
        if (empty($taskIds) || empty($studentIds)) {
            return [];
        }

        $rows = DB::table('academy_student_help_unlocks as u')
            ->join('academy_help_resources as r', 'r.id', '=', 'u.academy_help_resource_id')
            ->where('r.type', AcademyHelpResource::TYPE_TASK_HINT)
            ->whereIn('r.academy_session_task_id', $taskIds)
            ->whereIn('u.user_id', $studentIds)
            ->selectRaw('u.user_id, r.academy_session_task_id as task_id, COUNT(*) as cnt')
            ->groupBy('u.user_id', 'r.academy_session_task_id')
            ->get();

        $map = [];
        foreach ($rows as $row) {
            $map["{$row->user_id}:{$row->task_id}"] = (int) $row->cnt;
        }

        return $map;
    }

    /**
     * Atomic transactional unlock for a student exchanging XP for a debug guide or progressive task hint.
     *
     * Security invariants:
     * 1. Student must be enrolled & approved in Informatique AND parent session must be unlocked.
     * 2. Teacher MUST have opened the Debug Center (for debug_guide) or the task's hints (for task_hint)
     *    in `academy_help_access` — otherwise 403 "Aide non ouverte par le professeur".
     * 3. Row-level lock (`lockForUpdate`) on `users` prevents race-condition double spending.
     * 4. If already unlocked -> idempotent return with `content`, 0 XP deducted.
     * 5. If `task_hint` and `level > 1` -> requires `level - 1` hint on the same task to be unlocked first.
     * 6. Requires `academy_xp_points >= xp_cost` (otherwise 422 "XP insuffisants").
     *
     * @return array<string, mixed>
     */
    public function unlockForStudent(User $student, AcademyHelpResource $resource): array
    {
        if (!$this->accessService->isEligibleStudent($student)) {
            abort(
                response()->json([
                    'message' => "L'Académie Pratique est réservée exclusivement aux étudiants inscrits et validés dans l'espace informatique.",
                    'code'    => 'not_enrolled_informatique',
                ], 403)
            );
        }

        $sessionId = $resource->resolvedSessionId();
        if ($sessionId !== null) {
            $access = $this->accessService->resolveSessionAccessForStudent($student, $sessionId);
            if (!$access['unlocked']) {
                abort(
                    response()->json([
                        'message'     => "Cette séance est verrouillée : impossible de débloquer cette ressource d'aide.",
                        'lock_reason' => $access['reason'],
                    ], 403)
                );
            }
        }

        // Strict Teacher Help-Access Gate (default closed for debug_guide & task_hint!)
        // Targeted session documentation (`session_doc`) is always purchasable with XP whenever the session is unlocked.
        if ($resource->type !== AcademyHelpResource::TYPE_SESSION_DOC) {
            $helpOpen = $resource->type === AcademyHelpResource::TYPE_TASK_HINT && $resource->academy_session_task_id
                ? $this->isTaskHintsOpenForStudent($student, (int) $resource->academy_session_task_id)
                : ($sessionId !== null ? $this->isDebugCenterOpenForStudent($student, $sessionId) : false);

            if (!$helpOpen) {
                abort(
                    response()->json([
                        'message' => 'Aide non ouverte par le professeur',
                        'code'    => 'help_access_closed',
                    ], 403)
                );
            }
        }

        return DB::transaction(function () use ($student, $resource) {
            /** @var User $lockedUser */
            $lockedUser = User::query()
                ->whereKey($student->id)
                ->lockForUpdate()
                ->firstOrFail();

            // 1. Idempotency: if already unlocked, return content immediately with 0 XP spent
            $existing = AcademyStudentHelpUnlock::query()
                ->where('user_id', $lockedUser->id)
                ->where('academy_help_resource_id', $resource->id)
                ->first();

            if ($existing) {
                return [
                    'already_unlocked'  => true,
                    'xp_spent'          => 0,
                    'academy_xp_points' => (int) $lockedUser->academy_xp_points,
                    'level_stats'       => $this->gamification->levelStats((int) $lockedUser->academy_xp_points),
                    'resource'          => $this->formatForStudent($resource, [(int) $resource->id => true]),
                ];
            }

            // 2. Progressive level guard for task_hint (level > 1 requires level - 1 unlocked on same task)
            if (
                $resource->type === AcademyHelpResource::TYPE_TASK_HINT
                && (int) $resource->level > 1
                && $resource->academy_session_task_id
            ) {
                $prevLevel = (int) $resource->level - 1;

                $hasPrevLevelUnlocked = DB::table('academy_student_help_unlocks as u')
                    ->join('academy_help_resources as r', 'r.id', '=', 'u.academy_help_resource_id')
                    ->where('u.user_id', $lockedUser->id)
                    ->where('r.type', AcademyHelpResource::TYPE_TASK_HINT)
                    ->where('r.academy_session_task_id', $resource->academy_session_task_id)
                    ->where('r.level', $prevLevel)
                    ->exists();

                if (!$hasPrevLevelUnlocked) {
                    throw ValidationException::withMessages([
                        'level' => ["Vous devez d'abord débloquer l'indice de niveau {$prevLevel} pour cette tâche."],
                    ]);
                }
            }

            // 3. Strict XP balance check
            $cost = max(0, (int) $resource->xp_cost);
            if ((int) $lockedUser->academy_xp_points < $cost) {
                throw ValidationException::withMessages([
                    'xp' => ['XP insuffisants'],
                ]);
            }

            // 4. Atomic decrement + unlock persistence
            if ($cost > 0) {
                $lockedUser->decrement('academy_xp_points', $cost);
                $lockedUser->refresh();
            }

            AcademyStudentHelpUnlock::create([
                'user_id'                  => $lockedUser->id,
                'academy_help_resource_id' => $resource->id,
                'xp_spent'                 => $cost,
                'unlocked_at'              => now(),
            ]);

            // 5. Return unlocked resource with full content + updated XP balance
            return [
                'already_unlocked'  => false,
                'xp_spent'          => $cost,
                'academy_xp_points' => (int) $lockedUser->academy_xp_points,
                'level_stats'       => $this->gamification->levelStats((int) $lockedUser->academy_xp_points),
                'resource'          => $this->formatForStudent($resource, [(int) $resource->id => true]),
            ];
        });
    }
}
