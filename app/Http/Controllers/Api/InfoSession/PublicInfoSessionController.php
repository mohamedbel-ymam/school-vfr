<?php

namespace App\Http\Controllers\Api\InfoSession;

use App\Http\Controllers\Controller;
use App\Http\Requests\InfoSession\PublicInfoEnrollmentRequest;
use App\Models\Degree;
use App\Services\InfoSession\InfoEnrollmentService;
use App\Services\InfoSession\RollingCodeService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;

class PublicInfoSessionController extends Controller
{
    public function __construct(
        private readonly RollingCodeService $rollingCodes,
        private readonly InfoEnrollmentService $enrollmentService,
    ) {
    }

    /**
     * Public metadata for the "Séance d'informatique" registration page:
     * returns ONLY degrees list and public rules — NEVER exposes allowed_students.
     */
    public function meta()
    {
        $degrees = Degree::query()
            ->orderBy('name')
            ->get(['id', 'name', 'slug']);

        return response()->json([
            'degrees'          => $degrees,
            'email_domain'     => '@takwa.com',
            'code_ttl_seconds' => (int) config('services.info_sessions.code_ttl_seconds', 60),
        ]);
    }

    /**
     * Step 1 on public page: validate the active 60-second code before unlocking the form.
     */
    public function verifyCode(Request $request)
    {
        $data = $request->validate([
            'access_code' => ['required', 'string', 'min:4', 'max:16'],
        ]);

        $code = $this->rollingCodes->verifyCode((string) $data['access_code']);
        if (!$code) {
            return response()->json([
                'valid'   => false,
                'message' => "Code invalide ou expiré. Veuillez saisir le code en cours affiché par l'administration.",
            ], 422);
        }

        return response()->json([
            'valid'             => true,
            'expires_at'        => $code->expires_at->toIso8601String(),
            'seconds_remaining' => $code->secondsRemaining(),
            'message'           => "Code validé. Vous pouvez compléter votre demande d'inscription.",
        ]);
    }

    /**
     * Step 2 on public page: submit enrollment with active code + whitelist verification + @takwa.com email.
     */
    public function register(PublicInfoEnrollmentRequest $request)
    {
        $enrollment = $this->enrollmentService->submitPublicEnrollment($request->validated());

        return response()->json([
            'message' => "Votre demande d'inscription a bien été enregistrée. Votre compte reste en attente de validation par l'administration.",
            'data'    => [
                'id'         => $enrollment->id,
                'first_name' => $enrollment->first_name,
                'last_name'  => $enrollment->last_name,
                'email'      => $enrollment->email,
                'degree'     => $enrollment->degree,
                'status'     => $enrollment->status,
            ],
        ], 201);
    }

    /**
     * Optional token-protected webhook endpoint for Render Cron Job / external cron to dispatch due SMS schedules.
     */
    public function cronDispatch(Request $request)
    {
        $expected = (string) config('services.info_sessions.cron_token', '');
        $provided = (string) ($request->header('X-Cron-Token') ?? $request->input('token') ?? '');

        if ($expected === '' || !hash_equals($expected, $provided)) {
            return response()->json(['message' => 'Accès non autorisé.'], 403);
        }

        Artisan::call('info-sms:dispatch-due');

        return response()->json([
            'ok'     => true,
            'output' => trim(Artisan::output()),
        ]);
    }
}
