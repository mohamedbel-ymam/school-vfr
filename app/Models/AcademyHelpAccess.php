<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AcademyHelpAccess extends Model
{
    public const SCOPE_DEGREE  = 'degree';
    public const SCOPE_GROUP   = 'group';
    public const SCOPE_STUDENT = 'student';

    public const SCOPES = [
        self::SCOPE_DEGREE,
        self::SCOPE_GROUP,
        self::SCOPE_STUDENT,
    ];

    protected $table = 'academy_help_access';

    protected $fillable = [
        'scope_type',
        'degree_id',
        'group_id',
        'student_id',
        'academy_session_id',
        'academy_session_task_id',
        'is_open',
        'updated_by',
    ];

    protected $casts = [
        'degree_id'               => 'integer',
        'group_id'                => 'integer',
        'student_id'              => 'integer',
        'academy_session_id'      => 'integer',
        'academy_session_task_id' => 'integer',
        'is_open'                 => 'boolean',
        'updated_by'              => 'integer',
    ];

    public function session(): BelongsTo
    {
        return $this->belongsTo(AcademySession::class, 'academy_session_id');
    }

    public function task(): BelongsTo
    {
        return $this->belongsTo(AcademySessionTask::class, 'academy_session_task_id');
    }

    public function degree(): BelongsTo
    {
        return $this->belongsTo(Degree::class, 'degree_id');
    }

    public function group(): BelongsTo
    {
        return $this->belongsTo(Group::class, 'group_id');
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(User::class, 'student_id');
    }
}
