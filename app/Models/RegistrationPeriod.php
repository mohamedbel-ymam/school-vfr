<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class RegistrationPeriod extends Model
{
    use HasFactory;

    protected $fillable = [
        'academic_year',
        'title',
        'starts_at',
        'ends_at',
        'is_active',
        'allowed_levels',
        'require_pre_authorization',
        'max_capacity_per_class',
        'instructions_fr',
    ];

    protected $casts = [
        'starts_at'                 => 'datetime',
        'ends_at'                   => 'datetime',
        'is_active'                 => 'boolean',
        'allowed_levels'            => 'array',
        'require_pre_authorization' => 'boolean',
        'max_capacity_per_class'    => 'integer',
    ];

    public function whitelist(): HasMany
    {
        return $this->hasMany(EligibleStudentWhitelist::class, 'period_id');
    }

    public function applications(): HasMany
    {
        return $this->hasMany(RegistrationApplication::class, 'period_id');
    }

    /**
     * Scope: currently open registration period (is_active = true AND now() in [starts_at, ends_at]).
     */
    public function scopeCurrentlyOpen(Builder $query): Builder
    {
        $now = now();

        return $query->where('is_active', true)
            ->where('starts_at', '<=', $now)
            ->where('ends_at', '>=', $now)
            ->orderByDesc('id');
    }

    public function isCurrentlyOpen(): bool
    {
        $now = now();
        return $this->is_active
            && $this->starts_at !== null
            && $this->ends_at !== null
            && $now->greaterThanOrEqualTo($this->starts_at)
            && $now->lessThanOrEqualTo($this->ends_at);
    }

    /**
     * Find the next upcoming active registration period (if currently closed).
     */
    public static function nextUpcoming(): ?self
    {
        return self::query()
            ->where('is_active', true)
            ->where('starts_at', '>', now())
            ->orderBy('starts_at')
            ->first();
    }
}
