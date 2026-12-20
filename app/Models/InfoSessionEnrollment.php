<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class InfoSessionEnrollment extends Model
{
    public const STATUS_PENDING  = 'pending';
    public const STATUS_APPROVED = 'approved';
    public const STATUS_REJECTED = 'rejected';

    protected $fillable = [
        'allowed_student_id',
        'user_id',
        'access_code_id',
        'first_name',
        'last_name',
        'email',
        'phone',
        'degree_id',
        'parent_name',
        'parent_email',
        'assigned_group_id',
        'status',
        'admin_notes',
        'reviewed_by',
        'reviewed_at',
    ];

    protected $casts = [
        'allowed_student_id' => 'integer',
        'user_id'            => 'integer',
        'access_code_id'     => 'integer',
        'degree_id'          => 'integer',
        'assigned_group_id'  => 'integer',
        'reviewed_by'        => 'integer',
        'reviewed_at'        => 'datetime',
    ];

    protected static function booted(): void
    {
        static::saved(function (self $enrollment): void {
            if ($enrollment->status === self::STATUS_APPROVED && $enrollment->user_id) {
                User::query()
                    ->whereKey($enrollment->user_id)
                    ->where('has_informatique_access', false)
                    ->update(['has_informatique_access' => true]);
            }
        });
    }

    public function allowedStudent(): BelongsTo
    {
        return $this->belongsTo(AllowedStudent::class, 'allowed_student_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function degree(): BelongsTo
    {
        return $this->belongsTo(Degree::class, 'degree_id');
    }

    public function assignedGroup(): BelongsTo
    {
        return $this->belongsTo(Group::class, 'assigned_group_id');
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    public function accessCode(): BelongsTo
    {
        return $this->belongsTo(InfoAccessCode::class, 'access_code_id');
    }
}
