<?php

namespace App\Http\Resources\Lab;

use Illuminate\Http\Resources\Json\JsonResource;

class LabExperimentResource extends JsonResource
{
    public function toArray($request): array
    {
        return [
            'id'                 => $this->id,
            'subject'            => $this->subject,
            'title'              => $this->title,
            'slug'               => $this->slug,
            'description'        => $this->description,
            'difficulty_level'   => $this->difficulty_level,
            'simulation_type'    => $this->simulation_type,
            'default_parameters'  => $this->default_parameters ?? [],
            'instructions'        => $this->instructions ?? [],
            'is_active'           => (bool) $this->is_active,
            'requires_assignment' => (bool) ($this->requires_assignment ?? false),
            'target_level'        => $this->target_level,
            'course_chapter'      => $this->course_chapter,
            'assignments_count'   => $this->whenCounted('assignments'),
            'created_at'         => optional($this->created_at)->toIso8601String(),
            'updated_at'         => optional($this->updated_at)->toIso8601String(),
        ];
    }
}
