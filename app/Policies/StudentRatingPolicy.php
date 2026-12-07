<?php

namespace App\Policies;

use App\Models\StudentRating;
use App\Models\User;

class StudentRatingPolicy
{
    public function view(User $user, StudentRating $rating): bool
    {
        if ($user->isAdminOrSuperAdmin()) {
            return true;
        }

        if ($user->isTeacher()) {
            return $rating->rater_role === 'teacher' && (int) $rating->rater_id === (int) $user->id;
        }

        if ($user->isStudent()) {
            return (int) $rating->student_id === (int) $user->id;
        }

        if ($user->isParent()) {
            return $user->children()->whereKey($rating->student_id)->exists();
        }

        return false;
    }

    public function update(User $user, StudentRating $rating): bool
    {
        if ($user->isAdminOrSuperAdmin()) {
            return true;
        }

        return $user->isTeacher()
            && $rating->rater_role === 'teacher'
            && (int) $rating->rater_id === (int) $user->id;
    }

    public function delete(User $user, StudentRating $rating): bool
    {
        return $user->isAdminOrSuperAdmin();
    }
}
