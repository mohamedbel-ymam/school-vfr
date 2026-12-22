<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class AcademyHelpResource extends Model
{
    public const TYPE_DEBUG_GUIDE = 'debug_guide';
    public const TYPE_TASK_HINT   = 'task_hint';
    public const TYPE_SESSION_DOC = 'session_doc';

    public const TYPES = [
        self::TYPE_DEBUG_GUIDE,
        self::TYPE_TASK_HINT,
        self::TYPE_SESSION_DOC,
    ];

    protected $table = 'academy_help_resources';

    protected $fillable = [
        'academy_session_id',
        'academy_session_task_id',
        'type',
        'level',
        'title',
        'content',
        'xp_cost',
        'order_index',
    ];

    protected $casts = [
        'academy_session_id'      => 'integer',
        'academy_session_task_id' => 'integer',
        'level'                   => 'integer',
        'xp_cost'                 => 'integer',
        'order_index'             => 'integer',
    ];

    public function session(): BelongsTo
    {
        return $this->belongsTo(AcademySession::class, 'academy_session_id');
    }

    public function task(): BelongsTo
    {
        return $this->belongsTo(AcademySessionTask::class, 'academy_session_task_id');
    }

    public function unlocks(): HasMany
    {
        return $this->hasMany(AcademyStudentHelpUnlock::class, 'academy_help_resource_id');
    }

    /**
     * Resolve parent AcademySession ID whether the resource is linked directly to a session or via a task.
     */
    public function resolvedSessionId(): ?int
    {
        if ($this->academy_session_id) {
            return (int) $this->academy_session_id;
        }

        if ($this->academy_session_task_id) {
            $task = $this->relationLoaded('task') ? $this->task : $this->task()->first(['id', 'academy_session_id']);
            return $task ? (int) $task->academy_session_id : null;
        }

        return null;
    }
}
