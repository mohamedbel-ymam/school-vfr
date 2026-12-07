<?php

namespace App\Http\Resources;

use Illuminate\Http\Resources\Json\JsonResource;

class UserSummaryResource extends JsonResource
{
    public function toArray($request): array
    {
        return [
            'id'                => $this->id,
            'firstname'         => $this->firstname,
            'lastname'          => $this->lastname,
            'full_name'         => $this->full_name,
            'degree_id'         => $this->degree_id,
            'avatar_public_url' => $this->avatar_public_url,
            'degree'            => $this->whenLoaded('degree', fn () => new DegreeResource($this->degree)),
        ];
    }
}
