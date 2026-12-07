<?php

namespace App\Policies;

use App\Models\LabSubmission;
use App\Models\User;

class LabSubmissionPolicy
{
    public function view(User $user, LabSubmission $submission): bool
    {
        if ($user->isAdminOrSuperAdmin()) {
            return true;
        }

        if ($user->isTeacher()) {
            $assignment = $submission->assignment;
            return $assignment !== null && (int) $assignment->teacher_id === (int) $user->id;
        }

        if ($user->isStudent()) {
            return (int) $submission->student_id === (int) $user->id;
        }

        if ($user->isParent()) {
            $student = $submission->student;
            return $student !== null && $user->isParentOf($student);
        }

        return false;
    }

    public function update(User $user, LabSubmission $submission): bool
    {
        if (!$user->isStudent()) {
            return false;
        }

        if ((int) $submission->student_id !== (int) $user->id) {
            return false;
        }

        return $submission->status !== LabSubmission::STATUS_GRADED;
    }

    public function grade(User $user, LabSubmission $submission): bool
    {
        if ($user->isAdminOrSuperAdmin()) {
            return true;
        }

        if (!$user->isTeacher()) {
            return false;
        }

        $assignment = $submission->assignment;
        return $assignment !== null && (int) $assignment->teacher_id === (int) $user->id;
    }
}
