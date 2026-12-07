<?php

namespace App\Policies;

use App\Models\Document;
use App\Models\User;

class DocumentPolicy
{
    public function view(User $user, Document $document): bool
    {
        if ($user->isAdminOrSuperAdmin()) {
            return true;
        }

        if ($user->isTeacher()) {
            return (int) $document->teacher_id === (int) $user->id;
        }

        if ($user->isStudent()) {
            return (int) $document->degree_id === (int) $user->degree_id;
        }

        if ($user->isParent()) {
            return $user->children()->where('degree_id', $document->degree_id)->exists();
        }

        return false;
    }

    public function delete(User $user, Document $document): bool
    {
        if ($user->isAdminOrSuperAdmin()) {
            return true;
        }

        return $user->isTeacher() && (int) $document->teacher_id === (int) $user->id;
    }
}
