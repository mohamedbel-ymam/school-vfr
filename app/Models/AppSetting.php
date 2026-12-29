<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schema;

class AppSetting extends Model
{
    public const KEY_ELAB_STUDENT_ACCESS = 'elab_student_access_enabled';
    public const KEY_STUDENT_DEPLOY_ACCESS = 'student_deploy_access_enabled';

    protected $fillable = [
        'key',
        'value',
        'updated_by',
    ];

    protected $casts = [
        'updated_by' => 'integer',
    ];

    public function updater(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }

    public static function cacheKey(string $key): string
    {
        return "app_setting:{$key}";
    }

    public static function getBool(string $key, bool $default = true): bool
    {
        try {
            if (!Schema::hasTable('app_settings')) {
                return $default;
            }
        } catch (\Throwable $e) {
            return $default;
        }

        $raw = Cache::remember(self::cacheKey($key), 300, function () use ($key) {
            return self::query()->where('key', $key)->value('value');
        });

        if ($raw === null) {
            return $default;
        }

        return in_array(strtolower(trim((string) $raw)), ['1', 'true', 'yes', 'on'], true);
    }

    public static function setBool(string $key, bool $value, ?int $updatedBy = null): self
    {
        $setting = self::updateOrCreate(
            ['key' => $key],
            [
                'value'      => $value ? '1' : '0',
                'updated_by' => $updatedBy,
            ]
        );

        Cache::forget(self::cacheKey($key));

        return $setting->fresh(['updater:id,firstname,lastname']);
    }

    public static function isElabStudentAccessEnabled(): bool
    {
        $default = (bool) config('services.elab.student_access_default', true);
        return self::getBool(self::KEY_ELAB_STUDENT_ACCESS, $default);
    }

    public static function isStudentDeployAccessEnabled(): bool
    {
        return self::getBool(self::KEY_STUDENT_DEPLOY_ACCESS, true);
    }
}
