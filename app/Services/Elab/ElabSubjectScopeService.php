<?php

namespace App\Services\Elab;

use App\Models\LabAssignment;
use App\Models\LabExperiment;
use App\Models\Subject;
use App\Models\User;
use App\Services\InformatiqueAccess;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class ElabSubjectScopeService
{
    /**
     * Determine whether the user has unrestricted access to ALL E-Lab subjects.
     * - Admins / SuperAdmins: full access
     * - Informatique teachers: full access to ALL E-Lab disciplines
     * - Students & Parents: full catalog access (still gated by student E-Lab toggle / class assignments)
     * - All other teachers: strictly restricted to their own subject's E-Lab disciplines (or nothing)
     */
    public function hasFullAccess(?User $user): bool
    {
        if (!$user) {
            return false;
        }

        if ($user->isAdminOrSuperAdmin()) {
            return true;
        }

        if ($user->isTeacher()) {
            return InformatiqueAccess::isInformatiqueTeacher($user);
        }

        if ($user->isStudent() || $user->isParent()) {
            return true;
        }

        return false;
    }

    /**
     * Return the list of allowed `lab_experiments.subject` keys for this user,
     * OR `null` when the user has unrestricted access to all E-Lab disciplines.
     * Returns `[]` when a teacher has no mapped E-Lab discipline (sees nothing).
     *
     * @return array<int, string>|null
     */
    public function allowedSubjectsFor(?User $user): ?array
    {
        if (!$user) {
            return [];
        }

        if ($this->hasFullAccess($user)) {
            return null;
        }

        if (!$user->isTeacher()) {
            return [];
        }

        $subjects = $this->resolveTeacherSchoolSubjects($user);
        if ($subjects->isEmpty()) {
            return [];
        }

        $rules = config('elab.teacher_subject_rules', []);
        $allowed = [];

        foreach ($subjects as $subject) {
            $code = $this->normalize((string) ($subject->code ?? ''));
            $name = $this->normalize((string) ($subject->name ?? ''));

            foreach ($rules as $rule) {
                $codes = array_map([$this, 'normalize'], $rule['codes'] ?? []);
                $keywords = array_map([$this, 'normalize'], $rule['keywords'] ?? []);

                $matchedByCode = $code !== '' && in_array($code, $codes, true);
                $matchedByName = false;
                if (!$matchedByCode && $name !== '') {
                    foreach ($keywords as $kw) {
                        if ($kw !== '' && str_contains($name, $kw)) {
                            $matchedByName = true;
                            break;
                        }
                    }
                }

                if ($matchedByCode || $matchedByName) {
                    foreach ($rule['lab_subjects'] ?? [] as $labSubj) {
                        $allowed[] = strtolower(trim((string) $labSubj));
                    }
                }
            }
        }

        return array_values(array_unique(array_filter($allowed)));
    }

    /**
     * Check whether the user can access a specific E-Lab subject key (e.g. 'physics', 'math', 'svt').
     */
    public function canAccessSubject(?User $user, string $labSubject): bool
    {
        $allowed = $this->allowedSubjectsFor($user);
        if ($allowed === null) {
            return true;
        }

        return in_array(strtolower(trim($labSubject)), $allowed, true);
    }

    /**
     * Check whether the user can view/use/assign a specific LabExperiment.
     *
     * Rules:
     * - Admins & SuperAdmins: always allowed.
     * - Inactive experiments: blocked for non-admins.
     * - Teachers: strictly scoped to their allowed E-Lab disciplines (both open AND course-dedicated experiments
     *   so they can preview and assign course-dedicated experiments to their target classes/levels).
     * - Students:
     *   - Open experiments (`requires_assignment = false`): always accessible in Sandbox.
     *   - Course-dedicated experiments (`requires_assignment = true`): ONLY accessible if the teacher
     *     has assigned this experiment to the student's level/class (`degree_id`).
     * - Parents:
     *   - Course-dedicated experiments (`requires_assignment = true`): ONLY accessible if assigned to
     *     at least one of their children's classes.
     */
    public function canAccessExperiment(?User $user, LabExperiment $experiment): bool
    {
        if (!$user) {
            return false;
        }

        if ($user->isAdminOrSuperAdmin()) {
            return true;
        }

        if (!$experiment->is_active) {
            return false;
        }

        if (!$this->canAccessSubject($user, (string) $experiment->subject)) {
            return false;
        }

        if ($experiment->requires_assignment) {
            if ($user->isStudent()) {
                if (!$user->degree_id) {
                    return false;
                }

                return LabAssignment::query()
                    ->where('experiment_id', $experiment->id)
                    ->where('class_id', $user->degree_id)
                    ->exists();
            }

            if ($user->isParent()) {
                $childDegreeIds = $user->children()
                    ->whereNotNull('degree_id')
                    ->pluck('degree_id')
                    ->unique()
                    ->all();

                if (empty($childDegreeIds)) {
                    return false;
                }

                return LabAssignment::query()
                    ->where('experiment_id', $experiment->id)
                    ->whereIn('class_id', $childDegreeIds)
                    ->exists();
            }
        }

        return true;
    }

    /**
     * Scope a LabExperiment query to the user's allowed subjects AND assignment visibility rules.
     * - For Admins & Teachers: only subject isolation applies (teachers see course-dedicated experiments
     *   for their subject so they can test & assign them).
     * - For Students:
     *   - `$sandboxOnly = true` (Free Explore / Sandbox tab): strictly `requires_assignment = false`
     *     (keeps all legacy/open experiments open; course-dedicated ones appear in "Mes TP assignés").
     *   - `$sandboxOnly = false` (general catalog): open experiments OR course-dedicated experiments
     *     explicitly assigned to the student's `degree_id`.
     * - For Parents: open experiments OR course-dedicated experiments assigned to their children's degrees.
     */
    public function applyExperimentScope(
        Builder $query,
        ?User $user,
        string $column = 'subject',
        bool $sandboxOnlyForStudents = false
    ): Builder {
        $allowed = $this->allowedSubjectsFor($user);

        if ($allowed !== null) {
            if (empty($allowed)) {
                return $query->whereRaw('1 = 0');
            }

            $query->whereIn($column, $allowed);
        }

        if ($user && !$user->isAdminOrSuperAdmin() && !$user->isTeacher()) {
            $this->applyStudentOrParentVisibility($query, $user, $sandboxOnlyForStudents);
        }

        return $query;
    }

    /**
     * Filter `requires_assignment = true` experiments for Students and Parents.
     */
    public function applyStudentOrParentVisibility(
        Builder $query,
        User $user,
        bool $sandboxOnly = false
    ): Builder {
        if ($sandboxOnly) {
            return $query->where('requires_assignment', false);
        }

        if ($user->isStudent()) {
            $degreeId = $user->degree_id;
            if (!$degreeId) {
                return $query->where('requires_assignment', false);
            }

            return $query->where(function (Builder $sub) use ($degreeId) {
                $sub->where('requires_assignment', false)
                    ->orWhereExists(function ($exists) use ($degreeId) {
                        $exists->select(DB::raw(1))
                            ->from('lab_assignments')
                            ->whereColumn('lab_assignments.experiment_id', 'lab_experiments.id')
                            ->where('lab_assignments.class_id', $degreeId);
                    });
            });
        }

        if ($user->isParent()) {
            $childDegreeIds = $user->children()
                ->whereNotNull('degree_id')
                ->pluck('degree_id')
                ->unique()
                ->all();

            if (empty($childDegreeIds)) {
                return $query->where('requires_assignment', false);
            }

            return $query->where(function (Builder $sub) use ($childDegreeIds) {
                $sub->where('requires_assignment', false)
                    ->orWhereExists(function ($exists) use ($childDegreeIds) {
                        $exists->select(DB::raw(1))
                            ->from('lab_assignments')
                            ->whereColumn('lab_assignments.experiment_id', 'lab_experiments.id')
                            ->whereIn('lab_assignments.class_id', $childDegreeIds);
                    });
            });
        }

        return $query->where('requires_assignment', false);
    }

    /**
     * Return structured scope metadata for the frontend (subject filter pills, badges & empty states).
     *
     * @return array<string, mixed>
     */
    public function metadataFor(?User $user): array
    {
        $fullAccess = $this->hasFullAccess($user);
        $allowed = $this->allowedSubjectsFor($user);
        $disciplinesConfig = config('elab.disciplines', []);

        // Count active experiments visible to this user per discipline in 1 SQL query
        $countsQuery = LabExperiment::query()
            ->when(!$user?->isAdminOrSuperAdmin(), fn ($q) => $q->active());

        if ($user && !$user->isAdminOrSuperAdmin() && !$user->isTeacher()) {
            $this->applyStudentOrParentVisibility($countsQuery, $user, false);
        }

        $counts = $countsQuery
            ->selectRaw('subject, COUNT(*) as total')
            ->groupBy('subject')
            ->pluck('total', 'subject')
            ->map(fn ($v) => (int) $v)
            ->all();

        $disciplines = [];
        foreach ($disciplinesConfig as $key => $meta) {
            $isAllowed = $fullAccess || (is_array($allowed) && in_array($key, $allowed, true));
            if (!$isAllowed) {
                continue;
            }

            $count = $counts[$key] ?? 0;

            // For full-access users, show only disciplines that currently have experiments (avoids cluttering with empty future tabs)
            // For subject-scoped teachers, include their own mapped discipline(s) even if count is 0 so UI shows an accurate empty state
            if ($fullAccess && $count === 0) {
                continue;
            }

            $disciplines[] = [
                'key'          => $key,
                'label'        => $meta['label'] ?? ucfirst($key),
                'active_count' => $count,
            ];
        }

        $teacherSubjectName = null;
        if ($user && $user->isTeacher() && !$user->isAdminOrSuperAdmin()) {
            $user->loadMissing('subject:id,name,code');
            $teacherSubjectName = $user->subject?->name;
        }

        return [
            'has_full_access'       => $fullAccess,
            'is_informatique_super' => (bool) ($user && $user->isTeacher() && !$user->isAdminOrSuperAdmin() && InformatiqueAccess::isInformatiqueTeacher($user)),
            'allowed_subjects'      => $allowed, // null = all, [] = none, or ['physics','chemistry'] etc.
            'teacher_subject_name'  => $teacherSubjectName,
            'disciplines'           => $disciplines,
            'total_available'       => array_sum(array_column($disciplines, 'active_count')),
        ];
    }

    /**
     * Resolve the school Subject record(s) taught by this teacher.
     * Uses `users.subject_id` primarily; falls back to `timetables`/`monthly_subject_plans` if `subject_id` is null.
     */
    protected function resolveTeacherSchoolSubjects(User $user)
    {
        if ($user->subject_id) {
            $subject = Subject::find($user->subject_id);
            if ($subject) {
                return collect([$subject]);
            }
        }

        $subjectIds = collect()
            ->merge(
                DB::table('timetables')
                    ->where('teacher_id', $user->id)
                    ->whereNotNull('subject_id')
                    ->pluck('subject_id')
            )
            ->merge(
                DB::table('monthly_subject_plans')
                    ->where('teacher_id', $user->id)
                    ->whereNotNull('subject_id')
                    ->pluck('subject_id')
            )
            ->map(fn ($id) => (int) $id)
            ->filter(fn ($id) => $id > 0)
            ->unique()
            ->values()
            ->all();

        if (empty($subjectIds)) {
            return collect();
        }

        return Subject::whereIn('id', $subjectIds)->get(['id', 'name', 'code']);
    }

    protected function normalize(string $value): string
    {
        return strtolower(trim(Str::ascii($value)));
    }
}
