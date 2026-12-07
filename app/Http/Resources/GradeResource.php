<?php

namespace App\Http\Resources;

use Illuminate\Http\Resources\Json\JsonResource;

class GradeResource extends JsonResource
{
    public function toArray($request): array
    {
        $max = (float) ($this->max_score ?? 0);
        $score = (float) ($this->score ?? 0);

        return [
            'id'         => $this->id,
            'student_id' => $this->student_id,
            'subject_id' => $this->subject_id,
            'teacher_id' => $this->teacher_id,
            'entered_by' => $this->entered_by,
            'term'       => $this->term,
            'exam_type'  => $this->exam_type,
            'title'      => $this->title,
            'score'      => $this->score,
            'max_score'  => $this->max_score,
            'percent'    => $max > 0 ? round(($score / $max) * 100, 2) : null,
            'graded_at'  => optional($this->graded_at)->toDateString(),
            'comment'    => $this->comment,
            'subject'    => $this->whenLoaded('subject', fn () => new SubjectResource($this->subject)),
            'student'    => $this->whenLoaded('student', fn () => new UserSummaryResource($this->student)),
            'teacher'    => $this->whenLoaded('teacher', fn () => new UserSummaryResource($this->teacher)),
            'created_at' => $this->created_at,
        ];
    }
}
