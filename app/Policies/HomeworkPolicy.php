<?php

namespace App\Policies;

use App\Models\Homework;
use App\Models\User;

class HomeworkPolicy
{
    public function view(User $user, Homework $homework): bool
    {
        if ($user->isAdminOrSuperAdmin()) {
            return true;
        }

        if ($user->isTeacher()) {
            return (int) $homework->teacher_id === (int) $user->id;
        }

        if ($user->isStudent()) {
            return (int) $homework->degree_id === (int) $user->degree_id;
        }

        if ($user->isParent()) {
            return $user->children()->where('degree_id', $homework->degree_id)->exists();
        }

        return false;
    }

    public function delete(User $user, Homework $homework): bool
    {
        if ($user->isAdminOrSuperAdmin()) {
            return true;
        }

        return $user->isTeacher() && (int) $homework->teacher_id === (int) $user->id;
    }
}
