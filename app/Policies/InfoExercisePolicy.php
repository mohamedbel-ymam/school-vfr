<?php

namespace App\Policies;

use App\Models\InfoExercise;
use App\Models\User;
use App\Services\InformatiqueAccess;

class InfoExercisePolicy
{
    public function view(User $user, InfoExercise $exercise): bool
    {
        $lesson = $exercise->lesson;
        if (!$lesson) {
            return false;
        }
        return app(InfoLessonPolicy::class)->view($user, $lesson);
    }

    public function create(User $user): bool
    {
        return InformatiqueAccess::isInformatiqueTeacher($user);
    }

    public function update(User $user, InfoExercise $exercise): bool
    {
        $lesson = $exercise->lesson;
        return $lesson !== null
            && InformatiqueAccess::isInformatiqueTeacher($user)
            && (int) $lesson->teacher_id === (int) $user->id;
    }

    public function delete(User $user, InfoExercise $exercise): bool
    {
        return $this->update($user, $exercise);
    }
}
