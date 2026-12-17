<?php

namespace App\Services\Academy;

use App\Models\AcademySession;
use App\Models\AcademySessionAccess;
use App\Models\AcademyTrack;
use App\Models\Degree;
use App\Models\Group;
use App\Models\InfoSessionEnrollment;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AcademyAccessService
{
    /**
     * Strict student eligibility check:
     * Access to the Academy is reserved EXCLUSIVELY for students enrolled AND approved
     * in the Informatique space (`users.is_approved = true` + approved `info_session_enrollments`).
     */
    public function isEligibleStudent(?User $user): bool
    {
        if (!$user || !$user->isStudent() || !$user->is_approved) {
            return false;
        }

        return InfoSessionEnrollment::query()
            ->where('user_id', $user->id)
            ->where('status', InfoSessionEnrollment::STATUS_APPROVED)
            ->exists();
    }

    /**
     * Query builder returning ONLY students enrolled and validated in the Informatique space.
     */
    public function eligibleStudentsQuery(?int $degreeId = null, ?int $groupId = null): Builder
    {
        $query = User::query()
            ->where('users.is_approved', true)
            ->where(function (Builder $q) {
                $q->where('users.role', 'student')
                    ->orWhereHas('roles', fn ($r) => $r->where('name', 'student'));
            })
            ->whereExists(function ($sub) {
                $sub->select(DB::raw(1))
                    ->from('info_session_enrollments')
                    ->whereColumn('info_session_enrollments.user_id', 'users.id')
                    ->where('info_session_enrollments.status', InfoSessionEnrollment::STATUS_APPROVED);
            });

        if ($degreeId !== null && $degreeId > 0) {
            $query->where('users.degree_id', $degreeId);
        }

        if ($groupId !== null && $groupId > 0) {
            $query->where(function (Builder $q) use ($groupId) {
                $q->where('users.group_id', $groupId)
                    ->orWhereHas('groups', fn ($g) => $g->where('groups.id', $groupId));
            });
        }

        return $query;
    }

    /**
     * Resolve deterministic access for a student on a given session.
     *
     * Priority hierarchy:
     * 1. Not enrolled & approved in Informatique -> locked (`not_enrolled_informatique`)
     * 2. Student globally restricted (`academy_restricted = true`) -> locked (`student_restricted`)
     * 3. Individual student override (`scope_type = student`) -> unlocked / locked (`student_override`)
     * 4. Group rule (`scope_type = group` matching student's group_id or group_user pivot) -> (`group_rule`)
     * 5. Degree rule (`scope_type = degree` matching student's degree_id) -> (`degree_rule`)
     * 6. Default -> locked (`default_locked`)
     *
     * @param  Collection<int, AcademySessionAccess>|null $sessionRules
     * @param  array<int>|null $studentGroupIds
     * @param  bool|null $isEligiblePrechecked
     * @return array{unlocked: bool, reason: string, override: ?string}
     */
    public function resolveSessionAccessForStudent(
        User $student,
        int $sessionId,
        ?Collection $sessionRules = null,
        ?array $studentGroupIds = null,
        ?bool $isEligiblePrechecked = null
    ): array {
        $eligible = $isEligiblePrechecked ?? $this->isEligibleStudent($student);
        if (!$eligible) {
            return [
                'unlocked' => false,
                'reason'   => 'not_enrolled_informatique',
                'override' => null,
            ];
        }

        if ((bool) $student->academy_restricted) {
            return [
                'unlocked' => false,
                'reason'   => 'student_restricted',
                'override' => null,
            ];
        }

        $rules = $sessionRules ?? AcademySessionAccess::query()
            ->where('academy_session_id', $sessionId)
            ->get();

        // 3. Individual student override
        $studentRule = $rules->first(
            fn (AcademySessionAccess $r) => $r->scope_type === AcademySessionAccess::SCOPE_STUDENT
                && (int) $r->student_id === (int) $student->id
        );
        if ($studentRule) {
            return [
                'unlocked' => $studentRule->status === AcademySessionAccess::STATUS_UNLOCKED,
                'reason'   => 'student_override',
                'override' => $studentRule->status,
            ];
        }

        // 4. Group rule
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
                fn (AcademySessionAccess $r) => $r->scope_type === AcademySessionAccess::SCOPE_GROUP
                    && in_array((int) $r->group_id, $groupIds, true)
            );

            if ($groupRules->isNotEmpty()) {
                $unlocked = $groupRules->contains(
                    fn (AcademySessionAccess $r) => $r->status === AcademySessionAccess::STATUS_UNLOCKED
                );
                return [
                    'unlocked' => $unlocked,
                    'reason'   => 'group_rule',
                    'override' => null,
                ];
            }
        }

        // 5. Degree (class) rule
        if ($student->degree_id) {
            $degreeRule = $rules->first(
                fn (AcademySessionAccess $r) => $r->scope_type === AcademySessionAccess::SCOPE_DEGREE
                    && (int) $r->degree_id === (int) $student->degree_id
            );

            if ($degreeRule) {
                return [
                    'unlocked' => $degreeRule->status === AcademySessionAccess::STATUS_UNLOCKED,
                    'reason'   => 'degree_rule',
                    'override' => null,
                ];
            }
        }

        // 6. Locked by default
        return [
            'unlocked' => false,
            'reason'   => 'default_locked',
            'override' => null,
        ];
    }

    /**
     * Toggle lock/unlock for a whole degree (class) or group.
     */
    public function setScopeAccess(
        AcademySession $session,
        string $scopeType,
        int $targetId,
        string $status,
        User $actor
    ): AcademySessionAccess {
        if (!in_array($status, [AcademySessionAccess::STATUS_UNLOCKED, AcademySessionAccess::STATUS_LOCKED], true)) {
            throw ValidationException::withMessages(['status' => ['Statut invalide (unlocked ou locked).']]);
        }

        if ($scopeType === AcademySessionAccess::SCOPE_DEGREE) {
            if (!Degree::whereKey($targetId)->exists()) {
                throw ValidationException::withMessages(['target_id' => ['Niveau / classe introuvable.']]);
            }

            return AcademySessionAccess::updateOrCreate(
                [
                    'academy_session_id' => $session->id,
                    'degree_id'          => $targetId,
                ],
                [
                    'scope_type' => AcademySessionAccess::SCOPE_DEGREE,
                    'group_id'   => null,
                    'student_id' => null,
                    'status'     => $status,
                    'updated_by' => $actor->id,
                ]
            );
        }

        if ($scopeType === AcademySessionAccess::SCOPE_GROUP) {
            if (!Group::whereKey($targetId)->exists()) {
                throw ValidationException::withMessages(['target_id' => ['Groupe introuvable.']]);
            }

            return AcademySessionAccess::updateOrCreate(
                [
                    'academy_session_id' => $session->id,
                    'group_id'           => $targetId,
                ],
                [
                    'scope_type' => AcademySessionAccess::SCOPE_GROUP,
                    'degree_id'  => null,
                    'student_id' => null,
                    'status'     => $status,
                    'updated_by' => $actor->id,
                ]
            );
        }

        throw ValidationException::withMessages(['scope_type' => ['Portée invalide (degree ou group).']]);
    }

    /**
     * Set or remove an individual student override on a session (`unlocked`, `locked`, or `inherit`/null).
     */
    public function setStudentOverride(
        AcademySession $session,
        User $student,
        ?string $status,
        User $actor
    ): ?AcademySessionAccess {
        if (!$this->isEligibleStudent($student)) {
            throw ValidationException::withMessages([
                'student_id' => ["Cet utilisateur n'est pas un élève inscrit et validé dans l'espace informatique."],
            ]);
        }

        if ($status === null || $status === '' || $status === 'inherit') {
            AcademySessionAccess::query()
                ->where('academy_session_id', $session->id)
                ->where('scope_type', AcademySessionAccess::SCOPE_STUDENT)
                ->where('student_id', $student->id)
                ->delete();

            return null;
        }

        if (!in_array($status, [AcademySessionAccess::STATUS_UNLOCKED, AcademySessionAccess::STATUS_LOCKED], true)) {
            throw ValidationException::withMessages(['status' => ['Statut invalide (unlocked, locked ou inherit).']]);
        }

        return AcademySessionAccess::updateOrCreate(
            [
                'academy_session_id' => $session->id,
                'student_id'         => $student->id,
            ],
            [
                'scope_type' => AcademySessionAccess::SCOPE_STUDENT,
                'degree_id'  => null,
                'group_id'   => null,
                'status'     => $status,
                'updated_by' => $actor->id,
            ]
        );
    }

    /**
     * Globally restrict or restore an eligible Informatique student's Academy access.
     */
    public function setStudentGlobalRestriction(User $student, bool $restricted): User
    {
        if (!$this->isEligibleStudent($student)) {
            throw ValidationException::withMessages([
                'student_id' => ["Cet utilisateur n'est pas un élève inscrit et validé dans l'espace informatique."],
            ]);
        }

        $student->forceFill(['academy_restricted' => $restricted])->save();

        return $student->fresh();
    }

    /**
     * Build the teacher control matrix for a track + selected class (degree) and/or group.
     *
     * @return array<string, mixed>
     */
    public function buildControlMatrix(AcademyTrack $track, ?int $degreeId = null, ?int $groupId = null): array
    {
        $selectedGroup = $groupId ? Group::with('degree:id,name,slug')->find($groupId) : null;
        if ($selectedGroup && !$degreeId) {
            $degreeId = (int) $selectedGroup->degree_id;
        }

        $sessions = $track->sessions()
            ->with([
                'debugGuides',
                'tasks' => fn ($q) => $q->with('hints')->orderBy('order_index')->orderBy('id'),
                'accessRules',
            ])
            ->get();

        $students = $this->eligibleStudentsQuery($degreeId, $groupId)
            ->with([
                'degree:id,name,slug',
                'groups:id,name,degree_id',
            ])
            ->orderBy('lastname')
            ->orderBy('firstname')
            ->get([
                'id',
                'firstname',
                'lastname',
                'email',
                'degree_id',
                'group_id',
                'is_approved',
                'academy_xp_points',
                'academy_restricted',
            ]);

        $sessionPayloads = $sessions->map(function (AcademySession $session) use ($degreeId, $groupId) {
            $rules = $session->accessRules;

            $degreeRule = $degreeId
                ? $rules->first(fn ($r) => $r->scope_type === AcademySessionAccess::SCOPE_DEGREE && (int) $r->degree_id === $degreeId)
                : null;

            $groupRule = $groupId
                ? $rules->first(fn ($r) => $r->scope_type === AcademySessionAccess::SCOPE_GROUP && (int) $r->group_id === $groupId)
                : null;

            // Active scope effective status shown on the big quick-toggle button
            if ($groupId) {
                $scopeStatus = $groupRule?->status ?? $degreeRule?->status ?? AcademySessionAccess::STATUS_LOCKED;
                $scopeSource = $groupRule ? 'group' : ($degreeRule ? 'degree_inherited' : 'default');
            } elseif ($degreeId) {
                $scopeStatus = $degreeRule?->status ?? AcademySessionAccess::STATUS_LOCKED;
                $scopeSource = $degreeRule ? 'degree' : 'default';
            } else {
                $scopeStatus = AcademySessionAccess::STATUS_LOCKED;
                $scopeSource = 'none';
            }

            $tierCounts = [
                'essentiel' => 0,
                'avance'    => 0,
                'boss'      => 0,
            ];
            foreach ($session->tasks as $t) {
                if (isset($tierCounts[$t->tier])) {
                    $tierCounts[$t->tier]++;
                }
            }

            $overridesCount = $rules->where('scope_type', AcademySessionAccess::SCOPE_STUDENT)->count();

            return [
                'id'                      => $session->id,
                'track_id'                => $session->track_id,
                'title'                   => $session->title,
                'slug'                    => $session->slug,
                'order_index'             => $session->order_index,
                'duration_minutes'        => $session->duration_minutes,
                'logic_riddle'            => $session->logic_riddle,
                'teacher_guide'           => $session->teacher_guide,
                'student_memo'            => $session->student_memo,
                'is_published'            => $session->is_published,
                'scope_status'            => $scopeStatus,
                'scope_source'            => $scopeSource,
                'group_rule_status'       => $groupRule?->status,
                'degree_rule_status'      => $degreeRule?->status,
                'student_overrides_count' => $overridesCount,
                'tasks_count'             => $session->tasks->count(),
                'tasks_count_by_tier'     => $tierCounts,
                'debug_guides_count'      => $session->debugGuides->count(),
                'debug_guides'            => $session->debugGuides->values(),
                'tasks'                   => $session->tasks->values(),
            ];
        })->values();

        $studentPayloads = $students->map(function (User $st) use ($sessions) {
            $groupIds = collect([$st->group_id])
                ->merge($st->groups->pluck('id'))
                ->filter()
                ->map(fn ($id) => (int) $id)
                ->unique()
                ->values()
                ->all();

            $primaryGroup = $st->groups->firstWhere('id', $st->group_id) ?? $st->groups->first();

            $sessionStates = [];
            foreach ($sessions as $s) {
                $sessionStates[(string) $s->id] = $this->resolveSessionAccessForStudent(
                    $st,
                    $s->id,
                    $s->accessRules,
                    $groupIds,
                    true // already filtered by eligibleStudentsQuery
                );
            }

            return [
                'id'                 => $st->id,
                'firstname'          => $st->firstname,
                'lastname'           => $st->lastname,
                'full_name'          => trim("{$st->lastname} {$st->firstname}"),
                'email'              => $st->email,
                'degree_id'          => $st->degree_id ? (int) $st->degree_id : null,
                'degree_name'        => $st->degree?->name,
                'group_id'           => $primaryGroup ? (int) $primaryGroup->id : ($st->group_id ? (int) $st->group_id : null),
                'group_name'         => $primaryGroup?->name,
                'academy_xp_points'  => (int) ($st->academy_xp_points ?? 0),
                'academy_restricted' => (bool) ($st->academy_restricted ?? false),
                'session_states'     => $sessionStates,
            ];
        })->values();

        return [
            'track' => [
                'id'          => $track->id,
                'title'       => $track->title,
                'slug'        => $track->slug,
                'description' => $track->description,
                'language'    => $track->language,
                'color'       => $track->color,
                'icon'        => $track->icon,
                'order_index' => $track->order_index,
                'is_active'   => $track->is_active,
            ],
            'scope' => [
                'degree_id'  => $degreeId,
                'group_id'   => $groupId,
                'group_name' => $selectedGroup?->name,
            ],
            'sessions' => $sessionPayloads,
            'students' => $studentPayloads,
        ];
    }
}
