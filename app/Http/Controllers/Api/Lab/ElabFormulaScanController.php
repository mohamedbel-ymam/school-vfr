<?php

namespace App\Http\Controllers\Api\Lab;

use App\Http\Controllers\Controller;
use App\Services\Elab\ElabFormulaScanService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Validation\Rule;
use RuntimeException;

class ElabFormulaScanController extends Controller
{
    public const STUDENT_DAILY_LIMIT = 5;

    public function __construct(
        protected ElabFormulaScanService $scanner
    ) {}

    /**
     * Return current user's AI formula scan quota:
     * - Teachers & Admins: unlimited (`is_unlimited = true`)
     * - Students: 5 scans per day
     */
    public function quota(Request $request)
    {
        $user = $request->user();
        abort_unless(
            $user && $user->hasAnyRoleSafe(['admin', 'superadmin', 'teacher', 'student']),
            403
        );

        return response()->json([
            'data' => $this->buildQuotaPayload($user),
        ]);
    }

    /**
     * Scan a handwritten board drawing OR natural keyboard text via Gemini 2.5 Flash
     * and return structured, validated mathematical data for the E-Lab studio.
     */
    public function scan(Request $request)
    {
        $user = $request->user();
        abort_unless(
            $user && $user->hasAnyRoleSafe(['admin', 'superadmin', 'teacher', 'student']),
            403
        );

        $validated = $request->validate([
            'context'      => ['required', 'string', Rule::in([
                ElabFormulaScanService::CONTEXT_ANALYSIS,
                ElabFormulaScanService::CONTEXT_SPATIAL,
            ])],
            'mode'         => ['required', 'string', Rule::in(['handwriting', 'keyboard'])],
            'image_base64' => ['required_if:mode,handwriting', 'nullable', 'string', 'max:2800000'],
            'mime_type'    => ['nullable', 'string', Rule::in(['image/png', 'image/jpeg', 'image/webp'])],
            'text_input'   => ['required_if:mode,keyboard', 'nullable', 'string', 'max:500'],
        ]);

        // Enforce 5/day student quota ATOMICALLY before calling Gemini (prevents TOCTOU burst bypass)
        $isUnlimited = $user->isAdminOrSuperAdmin() || $user->isTeacher();
        $cacheKey = $this->quotaCacheKey((int) $user->id);
        $quotaReserved = false;

        if (!$isUnlimited) {
            $lock = Cache::lock("elab_scan_quota_lock:{$user->id}", 5);
            $quotaReserved = $lock->block(3, function () use ($cacheKey) {
                $usedToday = (int) Cache::get($cacheKey, 0);
                if ($usedToday >= self::STUDENT_DAILY_LIMIT) {
                    return false;
                }
                Cache::put($cacheKey, $usedToday + 1, now()->endOfDay());
                return true;
            });

            if (!$quotaReserved) {
                return response()->json([
                    'message' => "Limite quotidienne atteinte (5 scans IA / jour). Tu peux toujours saisir directement ta formule au clavier !",
                    'quota'   => $this->buildQuotaPayload($user),
                ], 429);
            }
        }

        try {
            $result = $this->scanner->scan(
                context: $validated['context'],
                mode: $validated['mode'],
                imageBase64: $validated['image_base64'] ?? null,
                mimeType: $validated['mime_type'] ?? 'image/png',
                textInput: $validated['text_input'] ?? null,
            );
        } catch (RuntimeException $e) {
            // Refund reserved slot on scan error so failed reads don't burn daily student quota
            if ($quotaReserved) {
                Cache::lock("elab_scan_quota_lock:{$user->id}", 5)->block(3, function () use ($cacheKey) {
                    $cur = (int) Cache::get($cacheKey, 0);
                    Cache::put($cacheKey, max(0, $cur - 1), now()->endOfDay());
                });
            }

            return response()->json([
                'message' => $e->getMessage(),
                'quota'   => $this->buildQuotaPayload($user),
            ], 422);
        }

        return response()->json([
            'data'  => $result,
            'quota' => $this->buildQuotaPayload($user),
        ]);
    }

    private function quotaCacheKey(int $userId): string
    {
        return 'elab_formula_scan:' . $userId . ':' . now()->format('Y-m-d');
    }

    /**
     * @return array<string, mixed>
     */
    private function buildQuotaPayload($user): array
    {
        $isUnlimited = $user->isAdminOrSuperAdmin() || $user->isTeacher();
        if ($isUnlimited) {
            return [
                'is_unlimited'    => true,
                'daily_limit'     => null,
                'used_today'      => null,
                'remaining_today' => null,
            ];
        }

        $used = (int) Cache::get($this->quotaCacheKey((int) $user->id), 0);
        return [
            'is_unlimited'    => false,
            'daily_limit'     => self::STUDENT_DAILY_LIMIT,
            'used_today'      => $used,
            'remaining_today' => max(0, self::STUDENT_DAILY_LIMIT - $used),
        ];
    }
}
