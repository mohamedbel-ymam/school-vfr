<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class AcademyTrack extends Model
{
    protected $table = 'academy_tracks';

    protected $fillable = [
        'title',
        'slug',
        'description',
        'language',
        'icon',
        'color',
        'order_index',
        'is_active',
        'created_by',
    ];

    protected $casts = [
        'order_index' => 'integer',
        'is_active'   => 'boolean',
        'created_by'  => 'integer',
    ];

    public function sessions(): HasMany
    {
        return $this->hasMany(AcademySession::class, 'track_id')
            ->orderBy('order_index')
            ->orderBy('id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
