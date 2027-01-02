<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StudentDeployment extends Model
{
    use HasFactory;

    public const TYPE_STATIC = 'static_web';
    public const TYPE_FLASK  = 'python_flask';

    public const STATUS_PENDING   = 'pending_review';
    public const STATUS_PUBLISHED = 'published';
    public const STATUS_REJECTED  = 'rejected';
    public const STATUS_SUSPENDED = 'suspended';

    protected $fillable = [
        'user_id',
        'slug',
        'title',
        'description',
        'project_type',
        'status',
        'source_mode',
        'staging_path',
        'live_path',
        'files_manifest',
        'total_size_bytes',
        'file_count',
        'entry_file',
        'assigned_port',
        'container_name',
        'runtime_status',
        'runtime_error',
        'version',
        'submitted_at',
        'reviewed_by',
        'reviewed_at',
        'review_feedback',
        'ai_verdict',
        'ai_score',
        'ai_report',
        'ai_audited_at',
        'security_status',
        'security_score',
        'security_report',
        'security_audited_at',
        'published_at',
    ];

    protected $casts = [
        'files_manifest'   => 'array',
        'total_size_bytes' => 'integer',
        'file_count'       => 'integer',
        'assigned_port'    => 'integer',
        'version'          => 'integer',
        'submitted_at'     => 'datetime',
        'reviewed_at'      => 'datetime',
        'ai_score'            => 'integer',
        'ai_report'           => 'array',
        'ai_audited_at'       => 'datetime',
        'security_score'      => 'integer',
        'security_report'     => 'array',
        'security_audited_at' => 'datetime',
        'published_at'        => 'datetime',
    ];

    protected $appends = ['live_url'];

    public function student(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    public function getLiveUrlAttribute(): string
    {
        $scheme = (string) config('services.student_deploy.scheme', 'https');
        $domain = ltrim((string) config('services.student_deploy.domain', 'takwa-projets.com'), '.');

        return "{$scheme}://{$this->slug}.{$domain}";
    }
}
