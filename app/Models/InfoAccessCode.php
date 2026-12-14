<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class InfoAccessCode extends Model
{
    protected $fillable = [
        'code',
        'created_by',
        'starts_at',
        'expires_at',
        'grace_until',
        'revoked_at',
        'single_use',
        'used_count',
        'last_used_at',
    ];

    protected $casts = [
        'created_by'   => 'integer',
        'starts_at'    => 'datetime',
        'expires_at'   => 'datetime',
        'grace_until'  => 'datetime',
        'revoked_at'   => 'datetime',
        'single_use'   => 'boolean',
        'used_count'   => 'integer',
        'last_used_at' => 'datetime',
    ];

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function isUsableNow(): bool
    {
        if ($this->revoked_at !== null) {
            return false;
        }
        if ($this->single_use && $this->used_count > 0) {
            return false;
        }
        return now()->lte($this->grace_until);
    }

    public function secondsRemaining(): int
    {
        if ($this->revoked_at !== null) {
            return 0;
        }
        return max(0, (int) now()->diffInSeconds($this->expires_at, false));
    }
}
