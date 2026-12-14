<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class InfoSmsSchedule extends Model
{
    public const STATUS_PENDING    = 'pending';
    public const STATUS_PROCESSING = 'processing';
    public const STATUS_SENT       = 'sent';
    public const STATUS_FAILED     = 'failed';
    public const STATUS_CANCELLED  = 'cancelled';

    protected $fillable = [
        'group_id',
        'session_date',
        'session_time',
        'send_at',
        'message_template',
        'channels',
        'include_parents',
        'sms_fallback_only',
        'auto_enabled',
        'status',
        'sent_at',
        'last_error',
        'created_by',
    ];

    protected $casts = [
        'group_id'          => 'integer',
        'session_date'      => 'date:Y-m-d',
        'send_at'           => 'datetime',
        'channels'          => 'array',
        'include_parents'   => 'boolean',
        'sms_fallback_only' => 'boolean',
        'auto_enabled'      => 'boolean',
        'sent_at'           => 'datetime',
        'created_by'        => 'integer',
    ];

    public function group(): BelongsTo
    {
        return $this->belongsTo(Group::class, 'group_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function logs(): HasMany
    {
        return $this->hasMany(SmsLog::class, 'schedule_id');
    }
}
