<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class InfoLesson extends Model
{
    use HasFactory;

    public const LANGUAGES = ['python', 'html', 'css', 'html_css'];

    protected $fillable = [
        'teacher_id',
        'class_id',
        'language',
        'title',
        'slug',
        'documentation_md',
        'tutorial_steps',
        'order_index',
        'is_published',
    ];

    protected $casts = [
        'tutorial_steps' => 'array',
        'order_index'    => 'integer',
        'is_published'   => 'boolean',
    ];

    public function teacher(): BelongsTo
    {
        return $this->belongsTo(User::class, 'teacher_id');
    }

    public function schoolClass(): BelongsTo
    {
        return $this->belongsTo(Degree::class, 'class_id');
    }

    public function exercises(): HasMany
    {
        return $this->hasMany(InfoExercise::class, 'lesson_id')->orderBy('id');
    }

    public function scopePublished(Builder $query): Builder
    {
        return $query->where('is_published', true);
    }

    public function scopeForLanguage(Builder $query, string $language): Builder
    {
        return $query->where('language', strtolower(trim($language)));
    }
}
