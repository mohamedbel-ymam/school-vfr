<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LabSubmission extends Model
{
    use HasFactory;

    public const STATUS_IN_PROGRESS = 'in_progress';
    public const STATUS_SUBMITTED   = 'submitted';
    public const STATUS_GRADED      = 'graded';

    public const STATUSES = [
        self::STATUS_IN_PROGRESS,
        self::STATUS_SUBMITTED,
        self::STATUS_GRADED,
    ];

    protected $fillable = [
        'assignment_id',
        'student_id',
        'recorded_data',
        'student_conclusion',
        'score',
        'teacher_feedback',
        'status',
        'submitted_at',
    ];

    protected $casts = [
        'assignment_id' => 'integer',
        'student_id'    => 'integer',
        'recorded_data' => 'array',
        'score'         => 'float',
        'submitted_at'  => 'datetime',
    ];

    public function assignment(): BelongsTo
    {
        return $this->belongsTo(LabAssignment::class, 'assignment_id');
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(User::class, 'student_id');
    }
}
