<?php

namespace App\Services\InfoSession;

use App\Models\InfoAccessCode;
use Illuminate\Support\Facades\DB;

class RollingCodeService
{
    /**
     * Get the currently active (unexpired, unrevoked) code, or rotate a fresh 60-second code.
     */
    public function getOrRotateActiveCode(?int $adminId = null, bool $singleUse = false, bool $forceNew = false): InfoAccessCode
    {
        return DB::transaction(function () use ($adminId, $singleUse, $forceNew) {
            if (!$forceNew) {
                $active = InfoAccessCode::query()
                    ->whereNull('revoked_at')
                    ->where('expires_at', '>', now())
                    ->where(function ($q) {
                        $q->where('single_use', false)
                          ->orWhere('used_count', 0);
                    })
                    ->orderByDesc('id')
                    ->lockForUpdate()
                    ->first();

                if ($active) {
                    return $active;
                }
            }

            // Revoke any previously unrevoked codes whose main window has expired (or all if forced)
            $revokeQuery = InfoAccessCode::query()->whereNull('revoked_at');
            if (!$forceNew) {
                $revokeQuery->where('expires_at', '<=', now());
            }
            $revokeQuery->update(['revoked_at' => now()]);

            $ttl   = max(15, (int) config('services.info_sessions.code_ttl_seconds', 60));
            $grace = max(0, min(15, (int) config('services.info_sessions.code_grace_seconds', 5)));

            $startsAt   = now();
            $expiresAt  = $startsAt->copy()->addSeconds($ttl);
            $graceUntil = $expiresAt->copy()->addSeconds($grace);

            return InfoAccessCode::create([
                'code'        => $this->generateUniqueCode(),
                'created_by'  => $adminId,
                'starts_at'   => $startsAt,
                'expires_at'  => $expiresAt,
                'grace_until' => $graceUntil,
                'single_use'  => $singleUse,
                'used_count'  => 0,
            ]);
        });
    }

    /**
     * Validate a submitted code (does NOT consume it — used for unlocking the form).
     */
    public function verifyCode(string $rawCode): ?InfoAccessCode
    {
        $normalized = strtoupper(preg_replace('/\s+/', '', trim($rawCode)) ?? '');
        if ($normalized === '') {
            return null;
        }

        $code = InfoAccessCode::query()
            ->where('code', $normalized)
            ->first();

        if (!$code || !$code->isUsableNow()) {
            return null;
        }

        return $code;
    }

    /**
     * Validate and atomically consume a code inside an active DB transaction.
     */
    public function validateAndConsumeInTransaction(string $rawCode): ?InfoAccessCode
    {
        $normalized = strtoupper(preg_replace('/\s+/', '', trim($rawCode)) ?? '');
        if ($normalized === '') {
            return null;
        }

        $code = InfoAccessCode::query()
            ->where('code', $normalized)
            ->lockForUpdate()
            ->first();

        if (!$code || !$code->isUsableNow()) {
            return null;
        }

        $updates = [
            'used_count'   => $code->used_count + 1,
            'last_used_at' => now(),
        ];

        if ($code->single_use) {
            $updates['revoked_at'] = now();
        }

        $code->update($updates);

        return $code->fresh();
    }

    /**
     * Immediately revoke a specific access code.
     */
    public function revoke(InfoAccessCode $code): InfoAccessCode
    {
        if ($code->revoked_at === null) {
            $code->update(['revoked_at' => now()]);
        }
        return $code->fresh();
    }

    /**
     * Generate a cryptographically secure 6-digit human-readable numeric code (e.g. "482915").
     */
    private function generateUniqueCode(): string
    {
        for ($attempt = 0; $attempt < 15; $attempt++) {
            $candidate = str_pad((string) random_int(100000, 999999), 6, '0', STR_PAD_LEFT);
            if (!InfoAccessCode::where('code', $candidate)->exists()) {
                return $candidate;
            }
        }

        return strtoupper(bin2hex(random_bytes(4)));
    }
}
