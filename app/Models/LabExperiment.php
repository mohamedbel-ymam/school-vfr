<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class LabExperiment extends Model
{
    use HasFactory;

    public const SUBJECTS = [
        'physics',
        'chemistry',
        'math',
        'svt',
        'english',
        'arabic',
        'history_geo',
        'islamic_edu',
        'french',
        'philosophy',
    ];
    public const DIFFICULTIES = ['beginner', 'intermediate', 'advanced'];

    protected $fillable = [
        'subject',
        'title',
        'slug',
        'description',
        'difficulty_level',
        'simulation_type',
        'default_parameters',
        'instructions',
        'is_active',
        'requires_assignment',
        'target_level',
        'course_chapter',
    ];

    protected $casts = [
        'default_parameters'  => 'array',
        'instructions'        => 'array',
        'is_active'           => 'boolean',
        'requires_assignment' => 'boolean',
    ];

    public function assignments(): HasMany
    {
        return $this->hasMany(LabAssignment::class, 'experiment_id');
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('is_active', true);
    }

    public function scopeOpenForSandbox(Builder $query): Builder
    {
        return $query->where('requires_assignment', false);
    }

    public function scopeCourseDedicated(Builder $query): Builder
    {
        return $query->where('requires_assignment', true);
    }

    public function scopeForSubject(Builder $query, string $subject): Builder
    {
        return $query->where('subject', strtolower(trim($subject)));
    }
}
