<?php

namespace App\Http\Resources;

use Illuminate\Http\Resources\Json\JsonResource;

class AttendanceRecordResource extends JsonResource
{
    public function toArray($request): array
    {
        return [
            'id'                    => $this->id,
            'attendance_session_id' => $this->attendance_session_id,
            'student_id'            => $this->student_id,
            'status'                => $this->status,
            'date'                  => $this->date,
            'marked_by'             => $this->marked_by,
            'marked_at'             => $this->marked_at,
            'student'               => $this->whenLoaded('student', fn () => new UserSummaryResource($this->student)),
            'session'               => $this->whenLoaded('session'),
        ];
    }
}
