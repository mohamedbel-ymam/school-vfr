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
     * IDs of classes (degrees) enrolled in Informatique via timetables, monthly plans, or degree name/slug.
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

        $ids = $ids->merge(
            DB::table('degrees')
                ->whereRaw('LOWER(name) LIKE ?', ['%informatique%'])
                ->orWhereRaw('LOWER(slug) LIKE ?', ['%informatique%'])
                ->pluck('id')
        );

        return $ids->map(fn ($id) => (int) $id)->filter(fn ($id) => $id > 0)->unique()->values()->all();
    }

    /**
     * Teacher strictly assigned to the Informatique subject/department.
     */
    public static function isInformatiqueTeacher(?User $user): bool
    {
        if (!$user || !$user->isTeacher() || $user->isAdminOrSuperAdmin()) {
            return false;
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
     * Student strictly belonging to a class (degree) enrolled in Informatique.
     */
    public static function isInformatiqueStudent(?User $user): bool
    {
        if (!$user || !$user->isStudent() || !$user->degree_id) {
            return false;
        }

        return in_array((int) $user->degree_id, self::enrolledClassIds(), true);
    }

    /**
     * Admin / SuperAdmin has strict READ-ONLY oversight.
     */
    public static function isAdminOversight(?User $user): bool
    {
        return (bool) ($user && $user->isAdminOrSuperAdmin());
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
