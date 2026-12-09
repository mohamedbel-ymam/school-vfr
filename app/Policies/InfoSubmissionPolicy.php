<?php

namespace App\Policies;

use App\Models\InfoExercise;
use App\Models\InfoSubmission;
use App\Models\User;
use App\Services\InformatiqueAccess;

class InfoSubmissionPolicy
{
    public function view(User $user, InfoSubmission $submission): bool
    {
        $role = InformatiqueAccess::roleFor($user);
        if ($role === 'admin_readonly') {
            return true;
        }
        if ($role === 'student') {
            return (int) $submission->student_id === (int) $user->id;
        }
        if ($role === 'teacher') {
            $lesson = $submission->exercise?->lesson;
            return $lesson !== null && (int) $lesson->teacher_id === (int) $user->id;
        }
        return false;
    }

    public function submit(User $user, InfoExercise $exercise): bool
    {
        if (!InformatiqueAccess::isInformatiqueStudent($user)) {
            return false;
        }
        return app(InfoExercisePolicy::class)->view($user, $exercise);
    }

    public function grade(User $user, InfoSubmission $submission): bool
    {
        if (!InformatiqueAccess::isInformatiqueTeacher($user)) {
            return false;
        }
        $lesson = $submission->exercise?->lesson;
        return $lesson !== null && (int) $lesson->teacher_id === (int) $user->id;
    }
}
