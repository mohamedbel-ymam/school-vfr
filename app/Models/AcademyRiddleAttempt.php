<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AcademyRiddleAttempt extends Model
{
    protected $table = 'academy_riddle_attempts';

    protected $fillable = [
        'academy_session_id',
        'student_id',
        'answer_text',
        'is_correct',
        'xp_awarded',
        'solved_at',
    ];

    protected $casts = [
        'academy_session_id' => 'integer',
        'student_id'         => 'integer',
        'is_correct'         => 'boolean',
        'xp_awarded'         => 'integer',
        'solved_at'          => 'datetime',
    ];

    public function session(): BelongsTo
    {
        return $this->belongsTo(AcademySession::class, 'academy_session_id');
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(User::class, 'student_id');
    }
}
