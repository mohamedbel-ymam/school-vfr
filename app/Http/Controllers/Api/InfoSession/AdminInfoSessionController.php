<?php

namespace App\Http\Controllers\Api\InfoSession;

use App\Http\Controllers\Controller;
use App\Http\Requests\InfoSession\SendGroupSmsRequest;
use App\Http\Requests\InfoSession\StoreAllowedStudentRequest;
use App\Http\Requests\InfoSession\StoreManualInfoStudentRequest;
use App\Http\Requests\InfoSession\StoreSmsScheduleRequest;
use App\Models\AllowedStudent;
use App\Models\Degree;
use App\Models\Group;
use App\Models\InfoAccessCode;
use App\Models\InfoSessionEnrollment;
use App\Models\InfoSmsSchedule;
use App\Models\PushSubscription;
use App\Models\SmsLog;
use App\Models\User;
use App\Services\InfoSession\InfoEnrollmentService;
use App\Services\InfoSession\InfoGroupAssignmentService;
use App\Services\InfoSession\RollingCodeService;
use App\Services\Notifications\SessionNotificationDispatcher;
use App\Services\Push\WebPushService;
use App\Services\Sms\InfoSessionSmsDispatcher;
use App\Support\NameNormalizer;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AdminInfoSessionController extends Controller
{
    public function __construct(
        private readonly RollingCodeService $rollingCodes,
        private readonly InfoEnrollmentService $enrollmentService,
        private readonly InfoGroupAssignmentService $groupAssignment,
        private readonly SessionNotificationDispatcher $notificationDispatcher,
        private readonly WebPushService $webPush,
    ) {
    }

    /* =====================================================================
     * 1. ROLLING ACCESS CODE (60 SECONDS)
     * ===================================================================== */

    public function currentCode(Request $request)
    {
        $singleUse = $request->boolean('single_use', false);
        $code = $this->rollingCodes->getOrRotateActiveCode($request->user()->id, $singleUse, false);

        return response()->json([
            'data' => $this->formatCodePayload($code),
        ]);
    }

    public function rotateCode(Request $request)
    {
        $singleUse = $request->boolean('single_use', false);
        $code = $this->rollingCodes->getOrRotateActiveCode($request->user()->id, $singleUse, true);

        return response()->json([
            'message' => 'Nouveau code temporaire généré (valable 60 secondes).',
            'data'    => $this->formatCodePayload($code),
        ], 201);
    }

    public function revokeCode(InfoAccessCode $code)
    {
        $revoked = $this->rollingCodes->revoke($code);

        return response()->json([
            'message' => 'Code révoqué immédiatement.',
            'data'    => $this->formatCodePayload($revoked),
        ]);
    }

    private function formatCodePayload(InfoAccessCode $code): array
    {
        return [
            'id'                => $code->id,
            'code'              => $code->code,
            'starts_at'         => $code->starts_at->toIso8601String(),
            'expires_at'        => $code->expires_at->toIso8601String(),
            'grace_until'       => $code->grace_until->toIso8601String(),
            'revoked_at'        => optional($code->revoked_at)->toIso8601String(),
            'single_use'        => (bool) $code->single_use,
            'used_count'        => (int) $code->used_count,
            'seconds_remaining' => $code->secondsRemaining(),
            'ttl_seconds'       => (int) config('services.info_sessions.code_ttl_seconds', 60),
            'grace_seconds'     => (int) config('services.info_sessions.code_grace_seconds', 5),
            'server_now'        => now()->toIso8601String(),
        ];
    }

    /* =====================================================================
     * 2. PRIVATE WHITELIST (`allowed_students`)
     * ===================================================================== */

    public function listWhitelist(Request $request)
    {
        $q = AllowedStudent::query()
            ->with([
                'degree:id,name,slug',
                'claimedByUser:id,firstname,lastname,email,is_approved,approval_status,group_id',
            ])
            ->orderBy('last_name')
            ->orderBy('first_name');

        if ($request->filled('status') && $request->string('status')->toString() !== 'all') {
            $q->where('status', $request->string('status')->toString());
        }
        if ($request->filled('degree_id')) {
            $q->where('degree_id', $request->integer('degree_id'));
        }
        if ($request->filled('q')) {
            $term = mb_strtolower(trim((string) $request->string('q')));
            $norm = NameNormalizer::normalize($term);
            $q->where(function ($sub) use ($term, $norm) {
                $sub->whereRaw('LOWER(full_name) LIKE ?', ["%{$term}%"])
                    ->orWhere('normalized_name', 'LIKE', "%{$norm}%");
            });
        }

        $counts = [
            'total'     => AllowedStudent::count(),
            'available' => AllowedStudent::where('status', AllowedStudent::STATUS_AVAILABLE)->count(),
            'pending'   => AllowedStudent::where('status', AllowedStudent::STATUS_PENDING)->count(),
            'approved'  => AllowedStudent::where('status', AllowedStudent::STATUS_APPROVED)->count(),
        ];

        return response()->json([
            'data'    => $q->get(),
            'counts'  => $counts,
            'degrees' => Degree::orderBy('name')->get(['id', 'name', 'slug']),
        ]);
    }

    public function storeWhitelist(StoreAllowedStudentRequest $request)
    {
        $adminId = $request->user()->id;
        $defaultDegreeId = $request->filled('degree_id') ? $request->integer('degree_id') : null;

        // Bulk mode: VCF/CSV file OR bulk text lines ("Nom, Prénom[, Niveau]")
        if ($request->hasFile('csv_file') || $request->filled('bulk_lines')) {
            $file = $request->file('csv_file');
            $raw = $file
                ? (file_get_contents($file->getRealPath()) ?: '')
                : (string) $request->input('bulk_lines', '');

            $isVcf = ($file && strtolower((string) $file->getClientOriginalExtension()) === 'vcf')
                || str_contains($raw, 'BEGIN:VCARD');

            $degreesAll = Degree::all(['id', 'name', 'slug']);
            $degreesById = $degreesAll->pluck('id')->all();
            $degreesByName = $degreesAll->mapWithKeys(fn ($d) => [mb_strtolower(trim($d->name)) => $d->id])->all();

            $resolveDegreeFromText = function (string $hint) use ($degreesAll, $defaultDegreeId): ?int {
                $h = NameNormalizer::normalize($hint);
                foreach ($degreesAll as $d) {
                    $slug = strtolower((string) ($d->slug ?? ''));
                    $name = NameNormalizer::normalize((string) $d->name);
                    if (str_contains($h, 'tronc commun') || preg_match('/\btc\b/', $h)) {
                        if ($slug === 'tronc-commun' || str_contains($name, 'tronc commun')) {
                            return $d->id;
                        }
                    }
                    if (str_contains($h, 'sc exp') || str_contains($h, '1bscexp') || str_contains($h, 'experiment')) {
                        if ($slug === 'bac1-se' || (str_contains($name, 'bac') && str_contains($name, 'exp'))) {
                            return $d->id;
                        }
                    }
                    if (str_contains($h, 'sc math') || str_contains($h, '1scmath') || str_contains($h, 'math')) {
                        if ($slug === 'bac1-sm' || (str_contains($name, 'bac') && str_contains($name, 'math'))) {
                            return $d->id;
                        }
                    }
                }
                return $defaultDegreeId;
            };

            $imported = 0;
            $duplicates = 0;
            $skipped = 0;

            if ($isVcf) {
                preg_match_all('/BEGIN:VCARD(.*?)END:VCARD/s', $raw, $matches);
                $cards = $matches[1] ?? [];

                foreach ($cards as $card) {
                    if (!preg_match('/^FN(?:;[^:]*)?:(.*)$/m', $card, $mFn)) {
                        $skipped++;
                        continue;
                    }
                    $rawFn = trim(strip_tags($mFn[1]));
                    $catHint = preg_match('/^CATEGORIES(?:;[^:]*)?:(.*)$/m', $card, $mCat) ? $mCat[1] : '';
                    $degreeId = $resolveDegreeFromText($catHint . ' ' . $rawFn);

                    $cleanFn = NameNormalizer::stripLevelSuffix($rawFn);
                    if ($cleanFn === '') {
                        $skipped++;
                        continue;
                    }

                    $parts = preg_split('/\s+/u', $cleanFn, 2) ?: [];
                    $firstName = $parts[0] ?? $cleanFn;
                    $lastName  = $parts[1] ?? $firstName;

                    $candidates = NameNormalizer::candidates($firstName, $lastName);
                    if (AllowedStudent::whereIn('normalized_name', $candidates)->exists()) {
                        $duplicates++;
                        continue;
                    }

                    $fullName = NameNormalizer::combine($firstName, $lastName);
                    AllowedStudent::create([
                        'first_name'      => $firstName,
                        'last_name'       => $lastName,
                        'full_name'       => $fullName,
                        'normalized_name' => NameNormalizer::normalize($fullName),
                        'degree_id'       => $degreeId,
                        'status'          => AllowedStudent::STATUS_AVAILABLE,
                        'created_by'      => $adminId,
                    ]);
                    $imported++;
                }

                return response()->json([
                    'message'    => "Import vCard (.vcf) terminé : {$imported} ajouté(s), {$duplicates} doublon(s) ignoré(s), {$skipped} ignoré(s).",
                    'imported'   => $imported,
                    'duplicates' => $duplicates,
                    'skipped'    => $skipped,
                ], 201);
            }

            $lines = preg_split('/\r\n|\r|\n/', trim($raw)) ?: [];

            foreach ($lines as $idx => $line) {
                $line = trim($line);
                if ($line === '') {
                    continue;
                }

                $sep = str_contains($line, ';') ? ';' : (str_contains($line, ',') ? ',' : null);
                if ($sep !== null) {
                    $cols = array_map('trim', str_getcsv($line, $sep));
                } else {
                    $parts = preg_split('/\s+/', $line, 2) ?: [];
                    $cols = $parts;
                }

                // Skip header row
                if ($idx === 0 && isset($cols[0]) && preg_match('/^(nom|last_name|prenom|first_name|full_name)$/i', $cols[0])) {
                    continue;
                }

                if (count($cols) < 2 || $cols[0] === '' || $cols[1] === '') {
                    $skipped++;
                    continue;
                }

                // Expected order: last_name, first_name [, degree]
                $lastName  = trim(strip_tags($cols[0]));
                $firstName = trim(strip_tags($cols[1]));
                $degreeId  = $defaultDegreeId;

                if (!empty($cols[2])) {
                    if (ctype_digit($cols[2]) && in_array((int) $cols[2], $degreesById, true)) {
                        $degreeId = (int) $cols[2];
                    } else {
                        $degreeId = $degreesByName[mb_strtolower($cols[2])] ?? $defaultDegreeId;
                    }
                }

                $candidates = NameNormalizer::candidates($firstName, $lastName);
                if (AllowedStudent::whereIn('normalized_name', $candidates)->exists()) {
                    $duplicates++;
                    continue;
                }

                $fullName = NameNormalizer::combine($firstName, $lastName);
                AllowedStudent::create([
                    'first_name'      => $firstName,
                    'last_name'       => $lastName,
                    'full_name'       => $fullName,
                    'normalized_name' => NameNormalizer::normalize($fullName),
                    'degree_id'       => $degreeId,
                    'status'          => AllowedStudent::STATUS_AVAILABLE,
                    'created_by'      => $adminId,
                ]);
                $imported++;
            }

            return response()->json([
                'message'    => "Import terminé : {$imported} ajouté(s), {$duplicates} doublon(s) ignoré(s), {$skipped} ligne(s) invalide(s).",
                'imported'   => $imported,
                'duplicates' => $duplicates,
                'skipped'    => $skipped,
            ], 201);
        }

        // Single entry mode
        $firstName = trim(strip_tags((string) $request->input('first_name')));
        $lastName  = trim(strip_tags((string) $request->input('last_name')));
        $candidates = NameNormalizer::candidates($firstName, $lastName);

        if (AllowedStudent::whereIn('normalized_name', $candidates)->exists()) {
            throw ValidationException::withMessages([
                'last_name' => ["Cet étudiant figure déjà dans la liste blanche (doublon interdit)."],
            ]);
        }

        $fullName = NameNormalizer::combine($firstName, $lastName);
        $entry = AllowedStudent::create([
            'first_name'      => $firstName,
            'last_name'       => $lastName,
            'full_name'       => $fullName,
            'normalized_name' => NameNormalizer::normalize($fullName),
            'degree_id'       => $defaultDegreeId,
            'status'          => AllowedStudent::STATUS_AVAILABLE,
            'created_by'      => $adminId,
        ]);

        return response()->json([
            'message' => 'Étudiant ajouté à la liste blanche privée.',
            'data'    => $entry->load('degree:id,name,slug'),
        ], 201);
    }

    public function destroyWhitelist(AllowedStudent $allowedStudent)
    {
        if ($allowedStudent->status !== AllowedStudent::STATUS_AVAILABLE) {
            return response()->json([
                'message' => "Impossible de supprimer cette entrée : elle est déjà liée à une inscription ({$allowedStudent->status}).",
            ], 422);
        }

        $allowedStudent->delete();

        return response()->json(['message' => 'Entrée retirée de la liste blanche.']);
    }

    /* =====================================================================
     * 3. PENDING ENROLLMENTS & ADMIN VALIDATION
     * ===================================================================== */

    public function listEnrollments(Request $request)
    {
        $status = (string) $request->input('status', 'pending');

        $q = InfoSessionEnrollment::query()
            ->with([
                'degree:id,name,slug',
                'allowedStudent:id,full_name,status,degree_id',
                'assignedGroup:id,name,degree_id,max_capacity',
                'reviewer:id,firstname,lastname',
            ])
            ->orderByDesc('created_at');

        if ($status !== '' && $status !== 'all') {
            $q->where('status', $status);
        }
        if ($request->filled('degree_id')) {
            $q->where('degree_id', $request->integer('degree_id'));
        }

        $counts = [
            'pending'  => InfoSessionEnrollment::where('status', InfoSessionEnrollment::STATUS_PENDING)->count(),
            'approved' => InfoSessionEnrollment::where('status', InfoSessionEnrollment::STATUS_APPROVED)->count(),
            'rejected' => InfoSessionEnrollment::where('status', InfoSessionEnrollment::STATUS_REJECTED)->count(),
        ];

        return response()->json([
            'data'   => $q->get(),
            'counts' => $counts,
        ]);
    }

    public function approveEnrollment(Request $request, InfoSessionEnrollment $enrollment)
    {
        $data = $request->validate([
            'admin_notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $result = $this->enrollmentService->approveEnrollment(
            $enrollment,
            $request->user(),
            $data['admin_notes'] ?? null
        );

        return response()->json([
            'message' => "Inscription validée. Étudiant affecté au groupe « {$result['group']->name} ».",
            'data'    => $result,
        ]);
    }

    public function rejectEnrollment(Request $request, InfoSessionEnrollment $enrollment)
    {
        $data = $request->validate([
            'admin_notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $updated = $this->enrollmentService->rejectEnrollment(
            $enrollment,
            $request->user(),
            $data['admin_notes'] ?? null
        );

        return response()->json([
            'message' => "Inscription refusée. L'entrée de la liste blanche a été libérée.",
            'data'    => $updated,
        ]);
    }

    /**
     * Admin manually creates an active, approved student account (bypassing rolling code,
     * keeping whitelist deduplication and max-12 degree group assignment strictly enforced).
     */
    public function createManualStudent(StoreManualInfoStudentRequest $request)
    {
        $result = $this->enrollmentService->createManualStudent(
            $request->validated(),
            $request->user()
        );

        return response()->json([
            'message' => "Étudiant « {$result['student']->full_name} » créé, activé et affecté au groupe « {$result['group']->name} ».",
            'data'    => $result,
        ], 201);
    }

    /* =====================================================================
     * 4. GROUPS OF MAX 12 PER DEGREE + STUDENT TRANSFER
     * ===================================================================== */

    public function listGroups(Request $request)
    {
        $degreeFilter = $request->filled('degree_id') ? $request->integer('degree_id') : null;

        $degrees = Degree::query()
            ->when($degreeFilter, fn ($q) => $q->where('id', $degreeFilter))
            ->orderBy('name')
            ->get(['id', 'name', 'slug']);

        $rawGroups = Group::query()
            ->with([
                'degree:id,name,slug',
                'students' => fn ($q) => $q->where('users.is_approved', true)
                    ->select('users.id', 'users.firstname', 'users.lastname', 'users.email', 'users.phone', 'users.degree_id', 'users.group_id')
                    ->orderBy('users.lastname')
                    ->orderBy('users.firstname'),
            ])
            ->when($degreeFilter, fn ($q) => $q->where('degree_id', $degreeFilter))
            ->orderBy('degree_id')
            ->orderBy('id')
            ->get();

        // Single query to determine which students have at least one active Web Push subscription
        $allStudentIds = $rawGroups->flatMap(fn (Group $g) => $g->students->pluck('id'))->unique()->values()->all();
        $pushActiveUserIds = empty($allStudentIds)
            ? []
            : PushSubscription::query()
                ->whereIn('user_id', $allStudentIds)
                ->distinct()
                ->pluck('user_id')
                ->flip()
                ->all();

        $groups = $rawGroups->map(function (Group $group) use ($pushActiveUserIds) {
            $max = min(InfoGroupAssignmentService::DEFAULT_MAX_CAPACITY, (int) ($group->max_capacity ?: 12));
            $students = $group->students->values()->map(function ($st) use ($pushActiveUserIds) {
                $arr = $st->toArray();
                $arr['has_push'] = isset($pushActiveUserIds[$st->id]);
                return $arr;
            });
            $pushCount = $students->where('has_push', true)->count();

            return [
                'id'                => $group->id,
                'degree_id'         => $group->degree_id,
                'degree'            => $group->degree,
                'name'              => $group->name,
                'slug'              => $group->slug,
                'description'       => $group->description,
                'max_capacity'      => $max,
                'students_count'    => $students->count(),
                'push_active_count' => $pushCount,
                'remaining_slots'   => max(0, $max - $students->count()),
                'is_full'           => $students->count() >= $max,
                'students'          => $students,
            ];
        });

        return response()->json([
            'data'               => $groups,
            'degrees'            => $degrees,
            'max_per_group'      => InfoGroupAssignmentService::DEFAULT_MAX_CAPACITY,
            'webpush_configured' => $this->webPush->isConfigured(),
        ]);
    }

    public function createGroup(Request $request)
    {
        $data = $request->validate([
            'degree_id'    => ['required', 'integer', 'exists:degrees,id'],
            'name'         => ['nullable', 'string', 'max:255'],
            'description'  => ['nullable', 'string', 'max:500'],
            'max_capacity' => ['nullable', 'integer', 'min:1', 'max:12'],
        ]);

        $degree = Degree::findOrFail((int) $data['degree_id']);
        $existingCount = Group::where('degree_id', $degree->id)->count();
        $nextNum = $existingCount + 1;
        $name = trim((string) ($data['name'] ?? '')) ?: "{$degree->name} — Groupe {$nextNum}";
        $cap = min(12, (int) ($data['max_capacity'] ?? 12));

        $baseSlug = Str::slug(($degree->slug ?: $degree->name) . '-' . $name);
        $slug = $baseSlug;
        $i = 1;
        while (Group::where('slug', $slug)->exists()) {
            $i++;
            $slug = "{$baseSlug}-{$i}";
        }

        $group = Group::create([
            'degree_id'    => $degree->id,
            'name'         => $name,
            'slug'         => $slug,
            'description'  => $data['description'] ?? "Groupe d'informatique (max {$cap} étudiants)",
            'max_capacity' => $cap,
        ]);

        return response()->json([
            'message' => "Groupe « {$group->name} » créé.",
            'data'    => $group->load('degree:id,name,slug'),
        ], 201);
    }

    public function moveStudent(Request $request)
    {
        $data = $request->validate([
            'student_id'      => ['required', 'integer', 'exists:users,id'],
            'target_group_id' => ['required', 'integer', 'exists:groups,id'],
        ]);

        $student = User::findOrFail((int) $data['student_id']);
        $targetGroup = Group::findOrFail((int) $data['target_group_id']);

        $movedGroup = $this->groupAssignment->moveStudentToGroup($student, $targetGroup);

        return response()->json([
            'message' => "{$student->full_name} a été déplacé vers le groupe « {$movedGroup->name} ».",
            'data'    => [
                'student_id' => $student->id,
                'group'      => $movedGroup,
            ],
        ]);
    }

    /* =====================================================================
     * 5. MULTI-CHANNEL NOTIFICATIONS (IN-APP + WEB PUSH, E-MAIL, SMS)
     * ===================================================================== */

    public function sendManualSms(SendGroupSmsRequest $request)
    {
        $data = $request->validated();
        $group = Group::with('degree:id,name,slug')->findOrFail((int) $data['group_id']);

        $channels = !empty($data['channels'])
            ? $data['channels']
            : [SessionNotificationDispatcher::CHANNEL_SMS];

        $includeParents = array_key_exists('include_parents', $data)
            ? (bool) $data['include_parents']
            : true;

        $smsFallbackOnly = array_key_exists('sms_fallback_only', $data)
            ? (bool) $data['sms_fallback_only']
            : false;

        $summary = $this->notificationDispatcher->dispatchToGroup(
            group: $group,
            messageTemplate: (string) $data['message'],
            sessionTime: (string) $data['session_time'],
            sessionDate: !empty($data['session_date']) ? date('d/m/Y', strtotime((string) $data['session_date'])) : null,
            channels: $channels,
            includeParents: $includeParents,
            smsFallbackOnly: $smsFallbackOnly,
            triggeredBy: $request->user()->id,
            mode: 'manual',
        );

        $parts = [];
        if (in_array(SessionNotificationDispatcher::CHANNEL_IN_APP_PUSH, $channels, true)) {
            $inApp = $summary['by_channel']['in_app']['sent'];
            $push = $summary['by_channel']['web_push']['sent'];
            $parts[] = "In-App: {$inApp}, Push: {$push}";
        }
        if (in_array(SessionNotificationDispatcher::CHANNEL_EMAIL, $channels, true)) {
            $em = $summary['by_channel']['email']['sent'] + $summary['by_channel']['email']['logged'];
            $parts[] = "E-mail: {$em}";
        }
        if (in_array(SessionNotificationDispatcher::CHANNEL_SMS, $channels, true)) {
            $sm = $summary['by_channel']['sms']['sent'] + $summary['by_channel']['sms']['logged'];
            $parts[] = "SMS ({$summary['sms_driver']}): {$sm}";
        }

        return response()->json([
            'message' => sprintf(
                "Notifications traitées pour %d étudiant(s) — %s.",
                $summary['students_count'],
                implode(' | ', $parts)
            ),
            'summary' => $summary,
        ]);
    }

    public function listSmsSchedules(Request $request)
    {
        $schedules = InfoSmsSchedule::query()
            ->with(['group:id,name,degree_id', 'group.degree:id,name'])
            ->when($request->filled('group_id'), fn ($q) => $q->where('group_id', $request->integer('group_id')))
            ->orderByDesc('send_at')
            ->limit(100)
            ->get();

        return response()->json([
            'data'               => $schedules,
            'driver'             => config('services.sms.driver', 'log'),
            'webpush_configured' => $this->webPush->isConfigured(),
            'mail_mailer'        => config('mail.default', 'log'),
        ]);
    }

    public function storeSmsSchedule(StoreSmsScheduleRequest $request)
    {
        $data = $request->validated();

        $preview = strtr((string) $data['message_template'], [
            '{heure}' => (string) $data['session_time'],
        ]);
        if (!InfoSessionSmsDispatcher::messageContainsTime($preview)) {
            throw ValidationException::withMessages([
                'message_template' => ["Le modèle de notification doit préciser l'heure de la séance (ou inclure le marqueur {heure})."],
            ]);
        }

        $channels = !empty($data['channels'])
            ? array_values(array_unique($data['channels']))
            : [SessionNotificationDispatcher::CHANNEL_IN_APP_PUSH, SessionNotificationDispatcher::CHANNEL_EMAIL];

        $schedule = InfoSmsSchedule::create([
            'group_id'          => (int) $data['group_id'],
            'session_date'      => $data['session_date'],
            'session_time'      => (string) $data['session_time'],
            'send_at'           => $data['send_at'],
            'message_template'  => (string) $data['message_template'],
            'channels'          => $channels,
            'include_parents'   => array_key_exists('include_parents', $data) ? (bool) $data['include_parents'] : true,
            'sms_fallback_only' => array_key_exists('sms_fallback_only', $data) ? (bool) $data['sms_fallback_only'] : false,
            'auto_enabled'      => array_key_exists('auto_enabled', $data) ? (bool) $data['auto_enabled'] : true,
            'status'            => InfoSmsSchedule::STATUS_PENDING,
            'created_by'        => $request->user()->id,
        ]);

        return response()->json([
            'message' => 'Envoi multi-canal automatique programmé avec succès.',
            'data'    => $schedule->load(['group:id,name,degree_id', 'group.degree:id,name']),
        ], 201);
    }

    public function toggleSmsSchedule(Request $request, InfoSmsSchedule $schedule)
    {
        if ($schedule->status === InfoSmsSchedule::STATUS_SENT) {
            return response()->json([
                'message' => 'Cette programmation a déjà été envoyée.',
            ], 422);
        }

        $next = $request->has('auto_enabled')
            ? $request->boolean('auto_enabled')
            : !$schedule->auto_enabled;

        $schedule->update(['auto_enabled' => $next]);

        return response()->json([
            'message' => $next ? 'Envoi automatique activé.' : 'Envoi automatique mis en pause.',
            'data'    => $schedule->fresh(['group:id,name,degree_id', 'group.degree:id,name']),
        ]);
    }

    public function destroySmsSchedule(InfoSmsSchedule $schedule)
    {
        $schedule->delete();
        return response()->json(['message' => 'Programmation supprimée.']);
    }

    public function dispatchDueSms()
    {
        Artisan::call('info-sms:dispatch-due');

        return response()->json([
            'message' => trim(Artisan::output()) ?: 'Vérification des envois programmés effectuée.',
        ]);
    }

    public function listSmsLogs(Request $request)
    {
        $logs = SmsLog::query()
            ->with(['group:id,name,degree_id', 'group.degree:id,name'])
            ->when($request->filled('group_id'), fn ($q) => $q->where('group_id', $request->integer('group_id')))
            ->when($request->filled('channel') && $request->string('channel')->toString() !== 'all', fn ($q) => $q->where('channel', $request->string('channel')->toString()))
            ->when($request->filled('recipient_type') && $request->string('recipient_type')->toString() !== 'all', fn ($q) => $q->where('recipient_type', $request->string('recipient_type')->toString()))
            ->when($request->filled('status') && $request->string('status')->toString() !== 'all', fn ($q) => $q->where('status', $request->string('status')->toString()))
            ->orderByDesc('created_at')
            ->limit(200)
            ->get();

        return response()->json([
            'data'               => $logs,
            'driver'             => config('services.sms.driver', 'log'),
            'webpush_configured' => $this->webPush->isConfigured(),
            'mail_mailer'        => config('mail.default', 'log'),
        ]);
    }
}
