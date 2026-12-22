<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class AcademySession extends Model
{
    protected $table = 'academy_sessions';

    protected $fillable = [
        'track_id',
        'title',
        'slug',
        'order_index',
        'duration_minutes',
        'logic_riddle',
        'teacher_guide',
        'student_memo',
        'is_published',
    ];

    protected $casts = [
        'track_id'         => 'integer',
        'order_index'      => 'integer',
        'duration_minutes' => 'integer',
        'logic_riddle'     => 'array',
        'teacher_guide'    => 'array',
        'is_published'     => 'boolean',
    ];

    public function track(): BelongsTo
    {
        return $this->belongsTo(AcademyTrack::class, 'track_id');
    }

    public function tasks(): HasMany
    {
        return $this->hasMany(AcademySessionTask::class, 'academy_session_id')
            ->orderBy('order_index')
            ->orderBy('id');
    }

    public function accessRules(): HasMany
    {
        return $this->hasMany(AcademySessionAccess::class, 'academy_session_id');
    }

    public function riddleAttempts(): HasMany
    {
        return $this->hasMany(AcademyRiddleAttempt::class, 'academy_session_id');
    }

    public function helpResources(): HasMany
    {
        return $this->hasMany(AcademyHelpResource::class, 'academy_session_id')
            ->orderBy('order_index')
            ->orderBy('level')
            ->orderBy('id');
    }

    public function debugGuides(): HasMany
    {
        return $this->hasMany(AcademyHelpResource::class, 'academy_session_id')
            ->where('type', AcademyHelpResource::TYPE_DEBUG_GUIDE)
            ->orderBy('order_index')
            ->orderBy('id');
    }

    public function sessionDocs(): HasMany
    {
        return $this->hasMany(AcademyHelpResource::class, 'academy_session_id')
            ->where('type', AcademyHelpResource::TYPE_SESSION_DOC)
            ->orderBy('order_index')
            ->orderBy('id');
    }
}
