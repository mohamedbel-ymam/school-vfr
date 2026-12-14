<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class AllowedStudent extends Model
{
    public const STATUS_AVAILABLE = 'available';
    public const STATUS_PENDING   = 'pending';
    public const STATUS_APPROVED  = 'approved';

    protected $fillable = [
        'first_name',
        'last_name',
        'full_name',
        'normalized_name',
        'degree_id',
        'status',
        'claimed_by_user_id',
        'consumed_at',
        'created_by',
    ];

    protected $casts = [
        'degree_id'          => 'integer',
        'claimed_by_user_id' => 'integer',
        'created_by'         => 'integer',
        'consumed_at'        => 'datetime',
    ];

    public function degree(): BelongsTo
    {
        return $this->belongsTo(Degree::class, 'degree_id');
    }

    public function claimedByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'claimed_by_user_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function enrollments(): HasMany
    {
        return $this->hasMany(InfoSessionEnrollment::class, 'allowed_student_id');
    }
}
