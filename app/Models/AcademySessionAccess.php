<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AcademySessionAccess extends Model
{
    public const SCOPE_DEGREE  = 'degree';
    public const SCOPE_GROUP   = 'group';
    public const SCOPE_STUDENT = 'student';

    public const STATUS_UNLOCKED = 'unlocked';
    public const STATUS_LOCKED   = 'locked';

    protected $table = 'academy_session_access';

    protected $fillable = [
        'academy_session_id',
        'scope_type',
        'degree_id',
        'group_id',
        'student_id',
        'status',
        'updated_by',
    ];

    protected $casts = [
        'academy_session_id' => 'integer',
        'degree_id'          => 'integer',
        'group_id'           => 'integer',
        'student_id'         => 'integer',
        'updated_by'         => 'integer',
    ];

    public function session(): BelongsTo
    {
        return $this->belongsTo(AcademySession::class, 'academy_session_id');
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

    public function updater(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }
}
