<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SmsLog extends Model
{
    public const CHANNEL_IN_APP   = 'in_app';
    public const CHANNEL_WEB_PUSH = 'web_push';
    public const CHANNEL_EMAIL    = 'email';
    public const CHANNEL_SMS      = 'sms';

    public const STATUS_SENT    = 'sent';
    public const STATUS_LOGGED  = 'logged';
    public const STATUS_FAILED  = 'failed';
    public const STATUS_SKIPPED = 'skipped';

    protected $fillable = [
        'group_id',
        'schedule_id',
        'channel',
        'recipient_user_id',
        'recipient_type',
        'recipient_name',
        'phone',
        'recipient_email',
        'session_time',
        'session_date',
        'message',
        'driver',
        'status',
        'provider_message_id',
        'error_message',
        'metadata',
        'mode',
        'triggered_by',
        'sent_at',
    ];

    protected $casts = [
        'group_id'          => 'integer',
        'schedule_id'       => 'integer',
        'recipient_user_id' => 'integer',
        'triggered_by'      => 'integer',
        'metadata'          => 'array',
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
