<?php

namespace App\Policies;

use App\Models\InfoLesson;
use App\Models\User;
use App\Services\InformatiqueAccess;

class InfoLessonPolicy
{
    public function viewAny(User $user): bool
    {
        return InformatiqueAccess::roleFor($user) !== null;
    }

    public function view(User $user, InfoLesson $lesson): bool
    {
        $role = InformatiqueAccess::roleFor($user);
        if ($role === 'admin_readonly') {
            return true;
        }
        if ($role === 'teacher') {
            return (int) $lesson->teacher_id === (int) $user->id || $lesson->is_published;
        }
        if ($role === 'student') {
            if (!$lesson->is_published) {
                return false;
            }
            return $lesson->class_id === null || (int) $lesson->class_id === (int) $user->degree_id;
        }
        return false;
    }

    public function create(User $user): bool
    {
        return InformatiqueAccess::isInformatiqueTeacher($user);
    }

    public function update(User $user, InfoLesson $lesson): bool
    {
        return InformatiqueAccess::isInformatiqueTeacher($user)
            && (int) $lesson->teacher_id === (int) $user->id;
    }

    public function delete(User $user, InfoLesson $lesson): bool
    {
        return $this->update($user, $lesson);
    }
}
