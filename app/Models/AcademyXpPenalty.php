<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AcademyXpPenalty extends Model
{
    protected $table = 'academy_xp_penalties';

    protected $fillable = [
        'student_id',
        'teacher_id',
        'academy_session_task_id',
        'academy_task_submission_id',
        'base_xp',
        'penalty_xp',
        'reason',
    ];

    protected $casts = [
        'student_id'                 => 'integer',
        'teacher_id'                 => 'integer',
        'academy_session_task_id'    => 'integer',
        'academy_task_submission_id' => 'integer',
        'base_xp'                    => 'integer',
        'penalty_xp'                 => 'integer',
    ];

    public function student(): BelongsTo
    {
        return $this->belongsTo(User::class, 'student_id');
    }

    public function teacher(): BelongsTo
    {
        return $this->belongsTo(User::class, 'teacher_id');
    }

    public function task(): BelongsTo
    {
        return $this->belongsTo(AcademySessionTask::class, 'academy_session_task_id');
    }

    public function submission(): BelongsTo
    {
        return $this->belongsTo(AcademyTaskSubmission::class, 'academy_task_submission_id');
    }
}
