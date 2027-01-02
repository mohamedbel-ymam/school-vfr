<?php

namespace App\Services\InfoSession;

use App\Models\Degree;
use App\Models\Group;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class InfoGroupAssignmentService
{
    public const DEFAULT_MAX_CAPACITY = 12;

    /**
     * Count approved students currently assigned to a given group (deduplicated across pivot and users.group_id).
     */
    public function countGroupStudents(Group $group): int
    {
        $pivotIds = DB::table('group_user')
            ->join('users', 'users.id', '=', 'group_user.user_id')
            ->where('group_user.group_id', $group->id)
            ->where('group_user.role', 'student')
            ->where('users.is_approved', true)
            ->pluck('users.id')
            ->all();

        $directIds = DB::table('users')
            ->where('group_id', $group->id)
            ->where('role', 'student')
            ->where('is_approved', true)
            ->pluck('id')
            ->all();

        return count(array_unique(array_merge($pivotIds, $directIds)));
    }

    /**
     * Assign a student to an available group strictly belonging to `$degreeId` with max 12 students.
     * Automatically creates a new group for that degree if all existing groups are full.
     */
    public function assignStudentToDegreeGroup(User $student, int $degreeId, ?int $maxCapacity = null): Group
    {
        $cap = $maxCapacity ?? (int) config('services.info_sessions.group_max_capacity', self::DEFAULT_MAX_CAPACITY);
        $cap = max(1, min($cap, self::DEFAULT_MAX_CAPACITY));

        return DB::transaction(function () use ($student, $degreeId, $cap) {
            // Lock the Degree row to serialize new group creation per degree under concurrent approvals
            $degree = Degree::query()->whereKey($degreeId)->lockForUpdate()->firstOrFail();

            // Lock all groups of this degree to prevent race conditions exceeding 12 students
            $groups = Group::query()
                ->where('degree_id', $degree->id)
                ->orderBy('id')
                ->lockForUpdate()
                ->get();

            $chosenGroup = null;

            foreach ($groups as $group) {
                $groupLimit = min($cap, (int) ($group->max_capacity ?: self::DEFAULT_MAX_CAPACITY));
                $currentCount = $this->countGroupStudents($group);

                // If student is already in this group and within cap, keep them there
                $alreadyMember = DB::table('group_user')
                    ->where('group_id', $group->id)
                    ->where('user_id', $student->id)
                    ->exists() || ((int) $student->group_id === (int) $group->id);

                if ($alreadyMember && $currentCount <= $groupLimit) {
                    $chosenGroup = $group;
                    break;
                }

                if ($currentCount < $groupLimit) {
                    $chosenGroup = $group;
                    break;
                }
            }

            if ($chosenGroup === null) {
                $nextNumber = $groups->count() + 1;
                $baseSlug = Str::slug(($degree->slug ?: $degree->name) . '-groupe-' . $nextNumber);
                $slug = $baseSlug;
                $suffix = 1;
                while (Group::where('slug', $slug)->exists()) {
                    $suffix++;
                    $slug = $baseSlug . '-' . $suffix;
                }

                $chosenGroup = Group::create([
                    'degree_id'    => $degree->id,
                    'name'         => "{$degree->name} — Groupe {$nextNumber}",
                    'slug'         => $slug,
                    'description'  => "Groupe d'informatique (max {$cap} étudiants) — {$degree->name}",
                    'max_capacity' => $cap,
                ]);
            }

            // Detach student from any previous groups so a student belongs to only 1 group per degree
            $student->groups()->detach();

            $chosenGroup->students()->syncWithoutDetaching([
                $student->id => ['role' => 'student'],
            ]);

            $student->forceFill([
                'degree_id' => $degree->id,
                'group_id'  => $chosenGroup->id,
            ])->save();

            return $chosenGroup->fresh(['degree:id,name,slug']);
        });
    }

    /**
     * Move an approved student from their current group to another group of the EXACT SAME degree,
     * strictly enforcing max 12 students in the target group.
     */
    public function moveStudentToGroup(User $student, Group $targetGroup): Group
    {
        return DB::transaction(function () use ($student, $targetGroup) {
            /** @var User $lockedStudent */
            $lockedStudent = User::query()->whereKey($student->id)->lockForUpdate()->firstOrFail();
            /** @var Group $lockedTarget */
            $lockedTarget = Group::query()->whereKey($targetGroup->id)->lockForUpdate()->firstOrFail();

            if (!$lockedStudent->isStudent()) {
                throw ValidationException::withMessages([
                    'student_id' => ["L'utilisateur sélectionné n'est pas un étudiant."],
                ]);
            }

            if ((int) $lockedStudent->degree_id !== (int) $lockedTarget->degree_id) {
                throw ValidationException::withMessages([
                    'target_group_id' => [
                        "Impossible de déplacer cet étudiant : le groupe cible appartient à un niveau différent.",
                    ],
                ]);
            }

            $alreadyInTarget = (int) $lockedStudent->group_id === (int) $lockedTarget->id
                && DB::table('group_user')
                    ->where('group_id', $lockedTarget->id)
                    ->where('user_id', $lockedStudent->id)
                    ->exists();

            if ($alreadyInTarget) {
                return $lockedTarget->fresh(['degree:id,name,slug']);
            }

            $limit = min(self::DEFAULT_MAX_CAPACITY, (int) ($lockedTarget->max_capacity ?: self::DEFAULT_MAX_CAPACITY));
            $currentCount = $this->countGroupStudents($lockedTarget);

            if ($currentCount >= $limit) {
                throw ValidationException::withMessages([
                    'target_group_id' => [
                        "Le groupe cible « {$lockedTarget->name} » a déjà atteint sa capacité maximale de {$limit} étudiants.",
                    ],
                ]);
            }

            // Detach from all previous groups and attach cleanly to target group
            $lockedStudent->groups()->detach();
            $lockedTarget->students()->attach($lockedStudent->id, ['role' => 'student']);

            $lockedStudent->forceFill(['group_id' => $lockedTarget->id])->save();

            return $lockedTarget->fresh(['degree:id,name,slug']);
        });
    }
}
