<?php

namespace App\Policies;

use App\Models\AttendanceSession;
use App\Models\User;

class AttendanceSessionPolicy
{
    public function view(User $user, AttendanceSession $session): bool
    {
        if ($user->isAdminOrSuperAdmin()) {
            return true;
        }

        if (!$user->isTeacher()) {
            return false;
        }

        if ($session->teacher_id !== null && (int) $session->teacher_id !== (int) $user->id) {
            return false;
        }

        return $session->degree_id !== null && $user->canAccessDegree((int) $session->degree_id);
    }

    public function mark(User $user, AttendanceSession $session): bool
    {
        return $this->view($user, $session);
    }
}
