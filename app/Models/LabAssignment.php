<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class LabAssignment extends Model
{
    use HasFactory;

    protected $fillable = [
        'experiment_id',
        'class_id',
        'teacher_id',
        'title',
        'custom_parameters',
        'due_date',
        'max_score',
    ];

    protected $casts = [
        'experiment_id'     => 'integer',
        'class_id'          => 'integer',
        'teacher_id'        => 'integer',
        'custom_parameters' => 'array',
        'due_date'          => 'datetime',
        'max_score'         => 'float',
    ];

    public function experiment(): BelongsTo
    {
        return $this->belongsTo(LabExperiment::class, 'experiment_id');
    }

    /**
     * Class relationship mapped to the existing `degrees` table.
     */
    public function schoolClass(): BelongsTo
    {
        return $this->belongsTo(Degree::class, 'class_id');
    }

    /**
     * Alias for consistency with existing Degree naming across the app.
     */
    public function degree(): BelongsTo
    {
        return $this->belongsTo(Degree::class, 'class_id');
    }

    public function teacher(): BelongsTo
    {
        return $this->belongsTo(User::class, 'teacher_id');
    }

    public function submissions(): HasMany
    {
        return $this->hasMany(LabSubmission::class, 'assignment_id');
    }

    /**
     * Merged simulation parameters: experiment defaults overridden by teacher's custom_parameters.
     */
    public function getEffectiveParametersAttribute(): array
    {
        $defaults = $this->relationLoaded('experiment')
            ? ($this->experiment?->default_parameters ?? [])
            : [];
        $custom = $this->custom_parameters ?? [];

        return array_replace_recursive(
            is_array($defaults) ? $defaults : [],
            is_array($custom) ? $custom : []
        );
    }
}
