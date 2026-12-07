<?php

namespace App\Policies;

use App\Models\LabAssignment;
use App\Models\User;

class LabAssignmentPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyRoleSafe(['admin', 'superadmin', 'teacher', 'student', 'parent']);
    }

    public function view(User $user, LabAssignment $assignment): bool
    {
        if ($user->isAdminOrSuperAdmin()) {
            return true;
        }

        if ($user->isTeacher()) {
            return (int) $assignment->teacher_id === (int) $user->id;
        }

        if ($user->isStudent()) {
            return (int) $assignment->class_id === (int) $user->degree_id;
        }

        if ($user->isParent()) {
            return $user->children()
                ->where('degree_id', $assignment->class_id)
                ->exists();
        }

        return false;
    }

    public function create(User $user): bool
    {
        return $user->hasAnyRoleSafe(['admin', 'superadmin', 'teacher']);
    }

    public function update(User $user, LabAssignment $assignment): bool
    {
        if ($user->isAdminOrSuperAdmin()) {
            return true;
        }

        return $user->isTeacher() && (int) $assignment->teacher_id === (int) $user->id;
    }

    public function delete(User $user, LabAssignment $assignment): bool
    {
        return $this->update($user, $assignment);
    }

    public function viewSubmissions(User $user, LabAssignment $assignment): bool
    {
        return $this->update($user, $assignment);
    }
}
