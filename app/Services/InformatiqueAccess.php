<?php

namespace App\Services;

use App\Models\Subject;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class InformatiqueAccess
{
    /**
     * IDs of subjects corresponding to Informatique / NSI / SNT.
     *
     * @return array<int>
     */
    public static function subjectIds(): array
    {
        return Subject::query()
            ->where(function ($q) {
                $q->whereRaw('LOWER(name) LIKE ?', ['%informatique%'])
                    ->orWhereRaw('LOWER(name) LIKE ?', ['%computer%'])
                    ->orWhereRaw('LOWER(code) IN (?, ?, ?, ?, ?)', ['info', 'inf', 'nsi', 'snt', 'cs']);
            })
            ->pluck('id')
            ->map(fn ($id) => (int) $id)
            ->all();
    }

    /**
     * IDs of classes (degrees) that contain Informatique-enabled students or Informatique timetable slots.
     * Used only for teacher class dropdowns (NOT to auto-grant access to non-enrolled students).
     *
     * @return array<int>
     */
    public static function enrolledClassIds(): array
    {
        $subjectIds = self::subjectIds();

        $ids = collect();

        if (!empty($subjectIds)) {
            $ids = $ids
                ->merge(
                    DB::table('timetables')
                        ->whereIn('subject_id', $subjectIds)
                        ->whereNotNull('degree_id')
                        ->pluck('degree_id')
                )
                ->merge(
                    DB::table('monthly_subject_plans')
                        ->whereIn('subject_id', $subjectIds)
                        ->whereNotNull('degree_id')
                        ->pluck('degree_id')
                );
        }

        $ids = $ids
            ->merge(
                DB::table('users')
                    ->where('has_informatique_access', true)
                    ->whereNotNull('degree_id')
                    ->pluck('degree_id')
            )
            ->merge(
                DB::table('degrees')
                    ->whereRaw('LOWER(name) LIKE ?', ['%informatique%'])
                    ->orWhereRaw('LOWER(slug) LIKE ?', ['%informatique%'])
                    ->pluck('id')
            );

        return $ids->map(fn ($id) => (int) $id)->filter(fn ($id) => $id > 0)->unique()->values()->all();
    }

    /**
     * Teacher strictly authorized for Informatique (Espace Informatique + Académie Pratique):
     * - Must have role `teacher` (and not admin)
     * - Must either have `users.has_informatique_access = true`, OR be linked to an Informatique subject
     *   via `subject_id`, `timetables`, or `monthly_subject_plans`.
     * All other teachers (Math, Physics, Languages, etc.) strictly return false.
     */
    public static function isInformatiqueTeacher(?User $user): bool
    {
        if (!$user || !$user->isTeacher() || $user->isAdminOrSuperAdmin()) {
            return false;
        }

        if (!array_key_exists('has_informatique_access', $user->getAttributes())) {
            $hasFlag = (bool) User::query()->whereKey($user->id)->value('has_informatique_access');
            $user->setAttribute('has_informatique_access', $hasFlag);
        }

        if ((bool) ($user->has_informatique_access ?? false)) {
            return true;
        }

        $subjectIds = self::subjectIds();
        if (empty($subjectIds)) {
            return false;
        }

        if ($user->subject_id !== null && in_array((int) $user->subject_id, $subjectIds, true)) {
            return true;
        }

        $viaTimetable = DB::table('timetables')
            ->where('teacher_id', $user->id)
            ->whereIn('subject_id', $subjectIds)
            ->exists();

        if ($viaTimetable) {
            return true;
        }

        return DB::table('monthly_subject_plans')
            ->where('teacher_id', $user->id)
            ->whereIn('subject_id', $subjectIds)
            ->exists();
    }

    /**
     * Student strictly authorized for Informatique (Espace Informatique + Académie Pratique):
     * - Must have role `student`
     * - Must be approved (`is_approved = true`)
     * - Must have explicit `has_informatique_access = true`
     *   (automatically granted when an Informatique enrollment is approved, or toggled by Admin/Info Teacher).
     * Whole-class membership alone NEVER grants access to non-enrolled students.
     */
    public static function isInformatiqueStudent(?User $user): bool
    {
        if (!$user || !$user->isStudent() || !$user->is_approved) {
            return false;
        }

        if (!array_key_exists('has_informatique_access', $user->getAttributes())) {
            $hasFlag = (bool) User::query()->whereKey($user->id)->value('has_informatique_access');
            $user->setAttribute('has_informatique_access', $hasFlag);
        }

        return (bool) ($user->has_informatique_access ?? false);
    }

    /**
     * Admin / SuperAdmin oversight & management access.
     */
    public static function isAdminOversight(?User $user): bool
    {
        return (bool) ($user && $user->isAdminOrSuperAdmin());
    }

    /**
     * Unified boolean used by `/api/me`, `EnsureInformatiqueAccess`, and React guards/menus.
     */
    public static function canAccess(?User $user): bool
    {
        return self::roleFor($user) !== null;
    }

    /**
     * Classes (degrees) where this Informatique teacher teaches Informatique.
     *
     * @return array<int>
     */
    public static function teacherClassIds(User $user): array
    {
        $subjectIds = self::subjectIds();
        if (empty($subjectIds)) {
            return [];
        }

        return collect()
            ->merge(
                DB::table('timetables')
                    ->where('teacher_id', $user->id)
                    ->whereIn('subject_id', $subjectIds)
                    ->whereNotNull('degree_id')
                    ->pluck('degree_id')
            )
            ->merge(
                DB::table('monthly_subject_plans')
                    ->where('teacher_id', $user->id)
                    ->whereIn('subject_id', $subjectIds)
                    ->whereNotNull('degree_id')
                    ->pluck('degree_id')
            )
            ->map(fn ($id) => (int) $id)
            ->filter(fn ($id) => $id > 0)
            ->unique()
            ->values()
            ->all();
    }

    /**
     * Normalized Informatique access role for UI & middleware.
     *
     * @return 'teacher'|'student'|'admin_readonly'|null
     */
    public static function roleFor(?User $user): ?string
    {
        if (self::isInformatiqueTeacher($user)) {
            return 'teacher';
        }
        if (self::isInformatiqueStudent($user)) {
            return 'student';
        }
        if (self::isAdminOversight($user)) {
            return 'admin_readonly';
        }

        return null;
    }
}
