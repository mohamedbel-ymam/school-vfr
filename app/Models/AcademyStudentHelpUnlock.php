<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AcademyStudentHelpUnlock extends Model
{
    protected $table = 'academy_student_help_unlocks';

    public $timestamps = false;

    protected $fillable = [
        'user_id',
        'academy_help_resource_id',
        'xp_spent',
        'unlocked_at',
    ];

    protected $casts = [
        'user_id'                  => 'integer',
        'academy_help_resource_id' => 'integer',
        'xp_spent'                 => 'integer',
        'unlocked_at'              => 'datetime',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function resource(): BelongsTo
    {
        return $this->belongsTo(AcademyHelpResource::class, 'academy_help_resource_id');
    }
}
