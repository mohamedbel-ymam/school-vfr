<?php

namespace App\Policies;

use App\Models\Grade;
use App\Models\User;

class GradePolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyRoleSafe(['admin', 'superadmin', 'teacher']);
    }

    public function view(User $user, Grade $grade): bool
    {
        if ($user->isAdminOrSuperAdmin()) {
            return true;
        }

        if ($user->isTeacher()) {
            return (int) $grade->entered_by === (int) $user->id
                || (int) $grade->teacher_id === (int) $user->id;
        }

        if ($user->isStudent()) {
            return (int) $grade->student_id === (int) $user->id;
        }

        if ($user->isParent()) {
            return $user->children()->whereKey($grade->student_id)->exists();
        }

        return false;
    }

    public function create(User $user): bool
    {
        return $user->hasAnyRoleSafe(['admin', 'superadmin', 'teacher']);
    }

    public function update(User $user, Grade $grade): bool
    {
        if ($user->isAdminOrSuperAdmin()) {
            return true;
        }

        return $user->isTeacher()
            && ((int) $grade->entered_by === (int) $user->id || (int) $grade->teacher_id === (int) $user->id);
    }

    public function delete(User $user, Grade $grade): bool
    {
        return $user->isAdminOrSuperAdmin();
    }
}
