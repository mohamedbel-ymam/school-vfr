<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class EligibleStudentWhitelist extends Model
{
    use HasFactory;

    protected $table = 'eligible_students_whitelist';

    protected $fillable = [
        'period_id',
        'student_code',
        'last_name',
        'first_name',
        'target_class_id',
        'is_used',
    ];

    protected $casts = [
        'is_used' => 'boolean',
    ];

    public function period(): BelongsTo
    {
        return $this->belongsTo(RegistrationPeriod::class, 'period_id');
    }

    public function targetClass(): BelongsTo
    {
        return $this->belongsTo(Degree::class, 'target_class_id');
    }
}
