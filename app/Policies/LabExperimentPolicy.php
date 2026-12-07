<?php

namespace App\Policies;

use App\Models\LabExperiment;
use App\Models\User;

class LabExperimentPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyRoleSafe(['admin', 'superadmin', 'teacher', 'student', 'parent']);
    }

    public function view(User $user, LabExperiment $experiment): bool
    {
        if ($user->isAdminOrSuperAdmin()) {
            return true;
        }

        return $experiment->is_active
            && $user->hasAnyRoleSafe(['teacher', 'student', 'parent']);
    }

    public function create(User $user): bool
    {
        return $user->isAdminOrSuperAdmin();
    }

    public function update(User $user, LabExperiment $experiment): bool
    {
        return $user->isAdminOrSuperAdmin();
    }

    public function delete(User $user, LabExperiment $experiment): bool
    {
        return $user->isAdminOrSuperAdmin();
    }

    public function toggle(User $user, LabExperiment $experiment): bool
    {
        return $user->isAdminOrSuperAdmin();
    }
}
