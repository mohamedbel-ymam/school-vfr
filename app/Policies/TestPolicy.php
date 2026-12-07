<?php

namespace App\Policies;

use App\Models\Test;
use App\Models\User;

class TestPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyRoleSafe(['admin', 'superadmin', 'teacher']);
    }

    public function view(User $user, Test $test): bool
    {
        if ($user->isAdminOrSuperAdmin()) {
            return true;
        }

        return $user->isTeacher() && (int) $test->teacher_id === (int) $user->id;
    }

    public function create(User $user): bool
    {
        return $user->hasAnyRoleSafe(['admin', 'superadmin', 'teacher']);
    }

    public function update(User $user, Test $test): bool
    {
        if ($user->isAdminOrSuperAdmin()) {
            return true;
        }

        return $user->isTeacher() && (int) $test->teacher_id === (int) $user->id;
    }

    public function delete(User $user, Test $test): bool
    {
        if ($user->isAdminOrSuperAdmin()) {
            return true;
        }

        return $user->isTeacher() && (int) $test->teacher_id === (int) $user->id;
    }
}
