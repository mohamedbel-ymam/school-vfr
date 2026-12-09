<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RegistrationApplication extends Model
{
    use HasFactory;

    public const STATUS_PENDING        = 'pending';
    public const STATUS_TEST_SCHEDULED = 'test_scheduled';
    public const STATUS_TEST_PASSED    = 'test_passed';
    public const STATUS_APPROVED       = 'approved';
    public const STATUS_REJECTED       = 'rejected';

    public const STATUSES = [
        self::STATUS_PENDING,
        self::STATUS_TEST_SCHEDULED,
        self::STATUS_TEST_PASSED,
        self::STATUS_APPROVED,
        self::STATUS_REJECTED,
    ];

    protected $fillable = [
        'period_id',
        'reference_number',
        'student_code',
        'first_name',
        'last_name',
        'date_of_birth',
        'gender',
        'email',
        'phone',
        'address',
        'requested_class_id',
        'parent_first_name',
        'parent_last_name',
        'parent_email',
        'parent_phone',
        'documents',
        'status',
        'test_date',
        'test_location',
        'test_score',
        'test_passed',
        'admin_notes',
        'reviewed_by',
        'reviewed_at',
    ];

    protected $casts = [
        'date_of_birth' => 'date:Y-m-d',
        'documents'     => 'array',
        'test_date'     => 'datetime',
        'test_score'    => 'float',
        'test_passed'   => 'boolean',
        'reviewed_at'   => 'datetime',
    ];

    public function period(): BelongsTo
    {
        return $this->belongsTo(RegistrationPeriod::class, 'period_id');
    }

    public function requestedClass(): BelongsTo
    {
        return $this->belongsTo(Degree::class, 'requested_class_id');
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    public static function generateReferenceNumber(string $academicYear): string
    {
        $yearPrefix = preg_replace('/[^0-9]/', '', substr($academicYear, 0, 4)) ?: now()->format('Y');

        do {
            $code = sprintf('PRE-%s-%04d', $yearPrefix, random_int(1000, 9999));
        } while (self::where('reference_number', $code)->exists());

        return $code;
    }
}
