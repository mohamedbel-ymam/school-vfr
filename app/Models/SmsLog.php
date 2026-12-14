<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SmsLog extends Model
{
    public const STATUS_SENT    = 'sent';
    public const STATUS_LOGGED  = 'logged';
    public const STATUS_FAILED  = 'failed';
    public const STATUS_SKIPPED = 'skipped';

    protected $fillable = [
        'group_id',
        'schedule_id',
        'recipient_user_id',
        'recipient_name',
        'phone',
        'session_time',
        'message',
        'driver',
        'status',
        'provider_message_id',
        'error_message',
        'mode',
        'triggered_by',
        'sent_at',
    ];

    protected $casts = [
        'group_id'          => 'integer',
        'schedule_id'       => 'integer',
        'recipient_user_id' => 'integer',
        'triggered_by'      => 'integer',
        'sent_at'           => 'datetime',
    ];

    public function group(): BelongsTo
    {
        return $this->belongsTo(Group::class, 'group_id');
    }

    public function schedule(): BelongsTo
    {
        return $this->belongsTo(InfoSmsSchedule::class, 'schedule_id');
    }

    public function recipient(): BelongsTo
    {
        return $this->belongsTo(User::class, 'recipient_user_id');
    }

    public function triggeredBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'triggered_by');
    }
}
