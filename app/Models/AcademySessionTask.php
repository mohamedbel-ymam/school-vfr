<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class AcademySessionTask extends Model
{
    public const TIER_ESSENTIEL = 'essentiel';
    public const TIER_AVANCE    = 'avance';
    public const TIER_BOSS      = 'boss';

    public const TIERS = [
        self::TIER_ESSENTIEL,
        self::TIER_AVANCE,
        self::TIER_BOSS,
    ];

    protected $table = 'academy_session_tasks';

    protected $fillable = [
        'academy_session_id',
        'title',
        'description',
        'tier',
        'xp_reward',
        'order_index',
        'starter_hint',
        'is_active',
    ];

    protected $casts = [
        'academy_session_id' => 'integer',
        'xp_reward'          => 'integer',
        'order_index'        => 'integer',
        'is_active'          => 'boolean',
    ];

    public function session(): BelongsTo
    {
        return $this->belongsTo(AcademySession::class, 'academy_session_id');
    }

    public function submissions(): HasMany
    {
        return $this->hasMany(AcademyTaskSubmission::class, 'academy_task_id');
    }

    public function helpResources(): HasMany
    {
        return $this->hasMany(AcademyHelpResource::class, 'academy_session_task_id')
            ->orderBy('level')
            ->orderBy('order_index')
            ->orderBy('id');
    }

    public function hints(): HasMany
    {
        return $this->hasMany(AcademyHelpResource::class, 'academy_session_task_id')
            ->where('type', AcademyHelpResource::TYPE_TASK_HINT)
            ->orderBy('level')
            ->orderBy('order_index')
            ->orderBy('id');
    }
}
