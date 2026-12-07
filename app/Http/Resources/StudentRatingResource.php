<?php

namespace App\Http\Resources;

use Illuminate\Http\Resources\Json\JsonResource;

class StudentRatingResource extends JsonResource
{
    public function toArray($request): array
    {
        return [
            'id'         => $this->id,
            'student_id' => $this->student_id,
            'rater_id'   => $this->rater_id,
            'rater_role' => $this->rater_role,
            'term'       => $this->term,
            'period'     => $this->period,
            'stars'      => (int) $this->stars,
            'rated_at'   => optional($this->rated_at)->toDateString(),
            'comment'    => $this->comment,
            'student'    => $this->whenLoaded('student', fn () => new UserSummaryResource($this->student)),
            'rater'      => $this->whenLoaded('rater', fn () => new UserSummaryResource($this->rater)),
        ];
    }
}
