<?php

namespace App\Policies;

use App\Models\LabExperiment;
use App\Models\User;
use App\Services\Elab\ElabSubjectScopeService;

class LabExperimentPolicy
{
    public function __construct(
        protected ElabSubjectScopeService $scopeService
    ) {}

    public function viewAny(User $user): bool
    {
        return $user->hasAnyRoleSafe(['admin', 'superadmin', 'teacher', 'student', 'parent']);
    }

    public function view(User $user, LabExperiment $experiment): bool
    {
        if ($user->isAdminOrSuperAdmin()) {
            return true;
        }

        if (!$user->hasAnyRoleSafe(['teacher', 'student', 'parent'])) {
            return false;
        }

        return $this->scopeService->canAccessExperiment($user, $experiment);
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
