<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class InfoExercise extends Model
{
    use HasFactory;

    protected $fillable = [
        'lesson_id',
        'title',
        'instructions_md',
        'starter_code',
        'expected_output_or_tests',
        'points',
        'due_date',
    ];

    protected $casts = [
        'starter_code'             => 'array',
        'expected_output_or_tests' => 'array',
        'points'                   => 'float',
        'due_date'                 => 'datetime',
    ];

    public function lesson(): BelongsTo
    {
        return $this->belongsTo(InfoLesson::class, 'lesson_id');
    }

    public function submissions(): HasMany
    {
        return $this->hasMany(InfoSubmission::class, 'exercise_id');
    }
}
