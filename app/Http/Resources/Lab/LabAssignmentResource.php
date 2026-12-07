<?php

namespace App\Http\Resources\Lab;

use App\Http\Resources\DegreeResource;
use App\Http\Resources\UserSummaryResource;
use Illuminate\Http\Resources\Json\JsonResource;

class LabAssignmentResource extends JsonResource
{
    public function toArray($request): array
    {
        return [
            'id'                   => $this->id,
            'experiment_id'        => $this->experiment_id,
            'class_id'             => $this->class_id,
            'teacher_id'           => $this->teacher_id,
            'title'                => $this->title,
            'custom_parameters'    => $this->custom_parameters ?? [],
            'effective_parameters' => $this->when(
                $this->relationLoaded('experiment'),
                fn () => $this->effective_parameters
            ),
            'due_date'             => optional($this->due_date)->toIso8601String(),
            'max_score'            => (float) $this->max_score,
            'experiment'           => $this->whenLoaded('experiment', fn () => new LabExperimentResource($this->experiment)),
            'school_class'         => $this->whenLoaded('schoolClass', fn () => new DegreeResource($this->schoolClass)),
            'teacher'              => $this->whenLoaded('teacher', fn () => new UserSummaryResource($this->teacher)),
            'submissions_count'    => $this->whenCounted('submissions'),
            'my_submission'        => $this->when(
                $this->relationLoaded('submissions') && $request->user()?->isStudent(),
                fn () => $this->submissions->first()
                    ? new LabSubmissionResource($this->submissions->first())
                    : null
            ),
            'created_at'           => optional($this->created_at)->toIso8601String(),
            'updated_at'           => optional($this->updated_at)->toIso8601String(),
        ];
    }
}
