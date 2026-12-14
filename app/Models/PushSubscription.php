<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PushSubscription extends Model
{
    protected $fillable = [
        'user_id',
        'endpoint',
        'endpoint_hash',
        'public_key',
        'auth_token',
        'content_encoding',
        'user_agent',
        'last_used_at',
    ];

    protected $casts = [
        'user_id'      => 'integer',
        'last_used_at' => 'datetime',
    ];

    protected $hidden = [
        'public_key',
        'auth_token',
    ];

    protected static function booted(): void
    {
        static::saving(function (PushSubscription $sub) {
            if ($sub->endpoint) {
                $sub->endpoint_hash = hash('sha256', trim($sub->endpoint));
            }
        });
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
