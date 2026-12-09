<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class InfoSubmission extends Model
{
    use HasFactory;

    protected $fillable = [
        'exercise_id',
        'student_id',
        'submitted_code',
        'passed_tests',
        'score',
        'teacher_feedback',
        'submitted_at',
    ];

    protected $casts = [
        'submitted_code' => 'array',
        'passed_tests'   => 'boolean',
        'score'          => 'float',
        'submitted_at'   => 'datetime',
    ];

    public function exercise(): BelongsTo
    {
        return $this->belongsTo(InfoExercise::class, 'exercise_id');
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(User::class, 'student_id');
    }
}
