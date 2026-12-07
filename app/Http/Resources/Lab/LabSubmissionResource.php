<?php

namespace App\Http\Resources\Lab;

use App\Http\Resources\UserSummaryResource;
use Illuminate\Http\Resources\Json\JsonResource;

class LabSubmissionResource extends JsonResource
{
    public function toArray($request): array
    {
        return [
            'id'                 => $this->id,
            'assignment_id'      => $this->assignment_id,
            'student_id'         => $this->student_id,
            'recorded_data'      => $this->recorded_data ?? [],
            'student_conclusion' => $this->student_conclusion,
            'score'              => $this->score !== null ? (float) $this->score : null,
            'teacher_feedback'   => $this->teacher_feedback,
            'status'             => $this->status,
            'submitted_at'       => optional($this->submitted_at)->toIso8601String(),
            'student'            => $this->whenLoaded('student', fn () => new UserSummaryResource($this->student)),
            'assignment'         => $this->whenLoaded('assignment', fn () => [
                'id'        => $this->assignment->id,
                'title'     => $this->assignment->title,
                'max_score' => (float) $this->assignment->max_score,
                'due_date'  => optional($this->assignment->due_date)->toIso8601String(),
            ]),
            'created_at'         => optional($this->created_at)->toIso8601String(),
            'updated_at'         => optional($this->updated_at)->toIso8601String(),
        ];
    }
}
