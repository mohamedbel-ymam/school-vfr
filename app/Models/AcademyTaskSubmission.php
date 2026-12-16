<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AcademyTaskSubmission extends Model
{
    public const STATUS_TODO           = 'todo';
    public const STATUS_PENDING_REVIEW = 'pending_review';
    public const STATUS_VALIDATED      = 'validated';
    public const STATUS_NEEDS_REVISION = 'needs_revision';

    protected $table = 'academy_task_submissions';

    protected $fillable = [
        'academy_task_id',
        'student_id',
        'status',
        'submission_text',
        'teacher_feedback',
        'xp_awarded',
        'reviewed_by',
        'submitted_at',
        'reviewed_at',
    ];

    protected $casts = [
        'academy_task_id' => 'integer',
        'student_id'      => 'integer',
        'xp_awarded'      => 'integer',
        'reviewed_by'     => 'integer',
        'submitted_at'    => 'datetime',
        'reviewed_at'     => 'datetime',
    ];

    public function task(): BelongsTo
    {
        return $this->belongsTo(AcademySessionTask::class, 'academy_task_id');
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(User::class, 'student_id');
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }
}
