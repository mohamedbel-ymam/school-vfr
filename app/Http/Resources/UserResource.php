<?php

namespace App\Http\Resources;

use Illuminate\Http\Resources\Json\JsonResource;

class UserResource extends JsonResource
{
    public function toArray($request): array
    {
        $isSelfOrAdmin = $request->user()
            && ($request->user()->isAdminOrSuperAdmin() || (int) $request->user()->id === (int) $this->id);

        return [
            'id'                => $this->id,
            'firstname'         => $this->firstname,
            'lastname'          => $this->lastname,
            'full_name'         => $this->full_name,
            'name'              => $this->full_name,
            'email'             => $this->when($isSelfOrAdmin, $this->email),
            'phone'             => $this->when($isSelfOrAdmin, $this->phone),
            'role'              => $this->role,
            'degree_id'         => $this->degree_id,
            'subject_id'        => $this->subject_id,
            'student_parent_id' => $this->when($isSelfOrAdmin, $this->student_parent_id),
            'avatar_public_url' => $this->avatar_public_url,
            'degree'            => $this->whenLoaded('degree', fn () => new DegreeResource($this->degree)),
            'subject'           => $this->whenLoaded('subject', fn () => new SubjectResource($this->subject)),
            'parent_user'       => $this->whenLoaded('parentUser', fn () => new UserSummaryResource($this->parentUser)),
            'groups'            => $this->whenLoaded('groups'),
            'created_at'        => $this->created_at,
        ];
    }
}
