<?php

namespace App\Http\Controllers\Api\Registration;

use App\Http\Controllers\Controller;
use App\Http\Requests\Registration\StoreRegistrationPeriodRequest;
use App\Models\Degree;
use App\Models\EligibleStudentWhitelist;
use App\Models\RegistrationApplication;
use App\Models\RegistrationPeriod;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class AdminRegistrationController extends Controller
{
    /* =====================================================================
     * PERIODS MANAGEMENT
     * ===================================================================== */

    public function listPeriods()
    {
        $periods = RegistrationPeriod::query()
            ->withCount([
                'whitelist',
                'applications',
                'applications as pending_count'        => fn ($q) => $q->where('status', 'pending'),
                'applications as test_scheduled_count' => fn ($q) => $q->where('status', 'test_scheduled'),
                'applications as test_passed_count'    => fn ($q) => $q->where('status', 'test_passed'),
                'applications as approved_count'       => fn ($q) => $q->where('status', 'approved'),
                'applications as rejected_count'       => fn ($q) => $q->where('status', 'rejected'),
            ])
            ->orderByDesc('id')
            ->get();

        $classes = Degree::query()->orderBy('name')->get(['id', 'name', 'slug']);

        return response()->json([
            'data'    => $periods,
            'classes' => $classes,
        ]);
    }

    public function storePeriod(StoreRegistrationPeriodRequest $request)
    {
        $period = RegistrationPeriod::create($request->validated());

        return response()->json([
            'message' => "Période d'inscription créée avec succès.",
            'data'    => $period,
        ], 201);
    }

    public function updatePeriod(StoreRegistrationPeriodRequest $request, RegistrationPeriod $period)
    {
        $period->update($request->validated());

        return response()->json([
            'message' => "Période d'inscription mise à jour.",
            'data'    => $period->fresh(),
        ]);
    }

    public function togglePeriod(Request $request, RegistrationPeriod $period)
    {
        $nextState = $request->has('is_active')
            ? $request->boolean('is_active')
            : !$period->is_active;

        $period->update(['is_active' => $nextState]);

        return response()->json([
            'message' => $nextState ? 'Période activée.' : 'Période désactivée.',
            'data'    => $period->fresh(),
        ]);
    }

    public function destroyPeriod(RegistrationPeriod $period)
    {
        $period->delete();

        return response()->json(['message' => 'Période supprimée.']);
    }

    /* =====================================================================
     * WHITELIST MANAGEMENT (Single entry + CSV import)
     * ===================================================================== */

    public function listWhitelist(RegistrationPeriod $period)
    {
        $entries = $period->whitelist()
            ->with('targetClass:id,name')
            ->orderBy('last_name')
            ->orderBy('first_name')
            ->get();

        return response()->json(['data' => $entries]);
    }

    public function addWhitelist(Request $request, RegistrationPeriod $period)
    {
        // Supports either CSV file upload (`csv_file`) or single JSON entry
        if ($request->hasFile('csv_file')) {
            $request->validate([
                'csv_file' => ['required', 'file', 'mimes:csv,txt', 'max:2048'],
            ]);

            $raw = file_get_contents($request->file('csv_file')->getRealPath()) ?: '';
            $lines = preg_split('/\r\n|\r|\n/', trim($raw));
            $degreesById = Degree::pluck('id')->all();
            $degreesByName = Degree::all()->mapWithKeys(fn ($d) => [mb_strtolower(trim($d->name)) => $d->id])->all();

            $imported = 0;
            $skipped = 0;

            foreach ($lines as $idx => $line) {
                $line = trim($line);
                if ($line === '') {
                    continue;
                }
                $sep = str_contains($line, ';') ? ';' : ',';
                $cols = array_map('trim', str_getcsv($line, $sep));

                // Skip header row if detected
                if ($idx === 0 && isset($cols[0]) && preg_match('/code|massar|cne|matricule/i', $cols[0])) {
                    continue;
                }

                if (count($cols) < 3 || $cols[0] === '' || $cols[1] === '' || $cols[2] === '') {
                    $skipped++;
                    continue;
                }

                $code = strtoupper($cols[0]);
                $lastName = strip_tags($cols[1]);
                $firstName = strip_tags($cols[2]);
                $targetClassId = null;

                if (!empty($cols[3])) {
                    if (ctype_digit($cols[3]) && in_array((int) $cols[3], $degreesById, true)) {
                        $targetClassId = (int) $cols[3];
                    } else {
                        $targetClassId = $degreesByName[mb_strtolower($cols[3])] ?? null;
                    }
                }

                $entry = EligibleStudentWhitelist::firstOrCreate(
                    ['period_id' => $period->id, 'student_code' => $code],
                    [
                        'last_name'       => $lastName,
                        'first_name'      => $firstName,
                        'target_class_id' => $targetClassId,
                        'is_used'         => false,
                    ]
                );

                if ($entry->wasRecentlyCreated) {
                    $imported++;
                } else {
                    $skipped++;
                }
            }

            return response()->json([
                'message'  => "{$imported} élève(s) importé(s), {$skipped} ignoré(s).",
                'imported' => $imported,
                'skipped'  => $skipped,
            ], 201);
        }

        $data = $request->validate([
            'student_code'    => ['required', 'string', 'min:2', 'max:60'],
            'last_name'       => ['required', 'string', 'min:2', 'max:120'],
            'first_name'      => ['required', 'string', 'min:2', 'max:120'],
            'target_class_id' => ['nullable', 'integer', 'exists:degrees,id'],
        ]);

        $code = strtoupper(trim($data['student_code']));

        $entry = EligibleStudentWhitelist::updateOrCreate(
            ['period_id' => $period->id, 'student_code' => $code],
            [
                'last_name'       => trim(strip_tags($data['last_name'])),
                'first_name'      => trim(strip_tags($data['first_name'])),
                'target_class_id' => $data['target_class_id'] ?? null,
            ]
        )->load('targetClass:id,name');

        return response()->json([
            'message' => 'Élève ajouté à la liste pré-autorisée.',
            'data'    => $entry,
        ], 201);
    }

    public function deleteWhitelistEntry(EligibleStudentWhitelist $entry)
    {
        $entry->delete();

        return response()->json(['message' => 'Entrée retirée de la liste.']);
    }

    /* =====================================================================
     * APPLICATIONS REVIEW, PRIVATE DOCUMENTS & ONE-CLICK APPROVAL
     * ===================================================================== */

    public function listApplications(Request $request)
    {
        $query = RegistrationApplication::query()
            ->with([
                'period:id,academic_year,title',
                'requestedClass:id,name',
                'reviewer:id,firstname,lastname',
            ])
            ->latest('id');

        if ($request->filled('period_id')) {
            $query->where('period_id', $request->integer('period_id'));
        }
        if ($request->filled('status') && in_array($request->query('status'), RegistrationApplication::STATUSES, true)) {
            $query->where('status', $request->query('status'));
        }
        if ($request->filled('requested_class_id')) {
            $query->where('requested_class_id', $request->integer('requested_class_id'));
        }
        if ($search = trim((string) $request->query('search', ''))) {
            $like = '%' . addcslashes($search, '%_\\') . '%';
            $query->where(function ($sub) use ($like) {
                $sub->where('reference_number', 'like', $like)
                    ->orWhere('student_code', 'like', $like)
                    ->orWhere('first_name', 'like', $like)
                    ->orWhere('last_name', 'like', $like)
                    ->orWhere('email', 'like', $like)
                    ->orWhere('parent_email', 'like', $like);
            });
        }

        $perPage = max(1, min((int) $request->integer('per_page', 30), 100));

        return response()->json($query->paginate($perPage));
    }

    public function showApplication(RegistrationApplication $application)
    {
        return response()->json([
            'data' => $application->load([
                'period:id,academic_year,title',
                'requestedClass:id,name',
                'reviewer:id,firstname,lastname',
            ]),
        ]);
    }

    /**
     * Serve private registration document ONLY to authenticated Admins.
     */
    public function streamDocument(RegistrationApplication $application, int $index)
    {
        $docs = is_array($application->documents) ? $application->documents : [];
        if (!isset($docs[$index]['path'])) {
            abort(404, 'Document introuvable.');
        }

        $path = (string) $docs[$index]['path'];
        // Prevent any path traversal outside registrations/
        if (!str_starts_with($path, 'registrations/') || str_contains($path, '..')) {
            abort(403, 'Chemin de document invalide.');
        }

        if (!Storage::disk('local')->exists($path)) {
            abort(404, 'Fichier introuvable sur le serveur.');
        }

        $filename = basename((string) ($docs[$index]['original_name'] ?? 'document'));

        return Storage::disk('local')->response($path, $filename, [
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control'          => 'private, no-store',
        ]);
    }

    /**
     * Step A (Admin): Schedule admission test for a pre-registered candidate.
     */
    public function scheduleTest(Request $request, RegistrationApplication $application)
    {
        if ($application->status === RegistrationApplication::STATUS_APPROVED) {
            return response()->json([
                'message' => 'Ce candidat est déjà définitivement admis.',
            ], 409);
        }

        $data = $request->validate([
            'test_date'     => ['required', 'date'],
            'test_location' => ['required', 'string', 'min:2', 'max:150'],
            'admin_notes'   => ['nullable', 'string', 'max:2000'],
        ]);

        $application->update([
            'status'        => RegistrationApplication::STATUS_TEST_SCHEDULED,
            'test_date'     => $data['test_date'],
            'test_location' => trim(strip_tags($data['test_location'])),
            'admin_notes'   => isset($data['admin_notes']) ? trim(strip_tags((string) $data['admin_notes'])) : $application->admin_notes,
            'reviewed_by'   => $request->user()->id,
            'reviewed_at'   => now(),
        ]);

        return response()->json([
            'message' => "Convocation au test d'admission enregistrée.",
            'data'    => $application->fresh()->load(['requestedClass:id,name', 'reviewer:id,firstname,lastname']),
        ]);
    }

    /**
     * Step B (Admin): Record admission test score & pass/fail result.
     * Passing moves status -> 'test_passed' (ready for final confirmation & adding to student list).
     * Failing moves status -> 'rejected'.
     */
    public function recordTestResult(Request $request, RegistrationApplication $application)
    {
        if ($application->status === RegistrationApplication::STATUS_APPROVED) {
            return response()->json([
                'message' => 'Ce candidat est déjà définitivement admis.',
            ], 409);
        }

        $data = $request->validate([
            'test_score'  => ['required', 'numeric', 'min:0', 'max:20'],
            'test_passed' => ['required', 'boolean'],
            'admin_notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $passed = (bool) $data['test_passed'];

        $application->update([
            'test_score'  => (float) $data['test_score'],
            'test_passed' => $passed,
            'status'      => $passed
                ? RegistrationApplication::STATUS_TEST_PASSED
                : RegistrationApplication::STATUS_REJECTED,
            'admin_notes' => isset($data['admin_notes']) ? trim(strip_tags((string) $data['admin_notes'])) : $application->admin_notes,
            'reviewed_by' => $request->user()->id,
            'reviewed_at' => now(),
        ]);

        return response()->json([
            'message' => $passed
                ? "Test d'admission validé ! Vous pouvez maintenant confirmer l'admission pour ajouter l'élève à la liste."
                : "Résultat enregistré : candidat non retenu suite au test d'admission.",
            'data'    => $application->fresh()->load(['requestedClass:id,name', 'reviewer:id,firstname,lastname']),
        ]);
    }

    /**
     * Step C (Admin): Final Admission Confirmation ("Confirmer l'admission & Ajouter à la liste"):
     * Strictly requires the candidate to have passed the admission test (`test_passed` = true).
     * 1. Links existing Parent by parent_email (siblings!) OR creates a new Parent account.
     * 2. Creates the Student account linked to requested_class_id and student_parent_id.
     * 3. Marks matching whitelist entry as is_used = true.
     * 4. Returns generated temporary credentials for the admin to share.
     */
    public function approve(Request $request, RegistrationApplication $application)
    {
        if ($application->status === RegistrationApplication::STATUS_APPROVED) {
            return response()->json([
                'message' => 'Ce candidat a déjà été définitivement admis et ajouté à la liste.',
            ], 409);
        }

        if ($application->status !== RegistrationApplication::STATUS_TEST_PASSED || !$application->test_passed) {
            return response()->json([
                'message' => "L'élève doit d'abord passer et réussir le test d'admission avant d'être confirmé et ajouté à la liste des élèves.",
            ], 422);
        }

        $notes = $request->input('admin_notes');

        // Ensure student email is not already taken
        $studentEmail = strtolower(trim($application->email));
        if (User::where('email', $studentEmail)->exists()) {
            return response()->json([
                'message' => "Un compte utilisateur existe déjà avec l'adresse e-mail élève ({$studentEmail}).",
            ], 422);
        }

        // Prevent student phone colliding with existing user or parent phone
        $studentPhone = $application->phone ? trim($application->phone) : null;
        if ($studentPhone && ($studentPhone === trim($application->parent_phone) || User::where('phone', $studentPhone)->exists())) {
            $studentPhone = null;
        }

        $result = DB::transaction(function () use ($request, $application, $notes, $studentEmail, $studentPhone) {
            /** @var RegistrationApplication $lockedApp */
            $lockedApp = RegistrationApplication::query()
                ->whereKey($application->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedApp->status === RegistrationApplication::STATUS_APPROVED) {
                abort(response()->json(['message' => 'Ce dossier a déjà été validé.'], 409));
            }

            $parentEmail = strtolower(trim($lockedApp->parent_email));
            $parentPhone = trim($lockedApp->parent_phone);

            // 1. Find existing parent by email (sibling support) — MUST actually have parent role!
            $parent = User::where('email', $parentEmail)->first();
            if ($parent && !$parent->isParent()) {
                abort(response()->json([
                    'message' => "L'adresse e-mail parent ({$parentEmail}) appartient déjà à un compte non-parent.",
                ], 422));
            }

            $parentCreated = false;
            $parentTempPassword = null;

            if (!$parent) {
                $parentTempPassword = Str::password(10, true, true, false, false);
                $safeParentPhone = User::where('phone', $parentPhone)->exists() ? null : $parentPhone;

                $parent = User::create([
                    'firstname' => $lockedApp->parent_first_name,
                    'lastname'  => $lockedApp->parent_last_name,
                    'email'     => $parentEmail,
                    'phone'     => $safeParentPhone,
                    'address'   => $lockedApp->address,
                    'password'  => Hash::make($parentTempPassword),
                ]);
                $parent->syncRoleEverywhere('parent');
                $parentCreated = true;
            }

            // 2. Create Student account linked to requested_class_id & parent
            $studentTempPassword = Str::password(10, true, true, false, false);

            $student = User::create([
                'firstname'         => $lockedApp->first_name,
                'lastname'          => $lockedApp->last_name,
                'date_of_birth'     => $lockedApp->date_of_birth?->format('Y-m-d'),
                'gender'            => $lockedApp->gender,
                'address'           => $lockedApp->address,
                'phone'             => $studentPhone,
                'email'             => $studentEmail,
                'password'          => Hash::make($studentTempPassword),
                'degree_id'         => $lockedApp->requested_class_id,
                'student_parent_id' => $parent->id,
            ]);
            $student->syncRoleEverywhere('student');

            // 3. Mark whitelist entry as used if present
            EligibleStudentWhitelist::query()
                ->where('period_id', $lockedApp->period_id)
                ->whereRaw('UPPER(student_code) = ?', [strtoupper(trim($lockedApp->student_code))])
                ->update(['is_used' => true]);

            // 4. Mark application as approved
            $lockedApp->update([
                'status'      => RegistrationApplication::STATUS_APPROVED,
                'admin_notes' => $notes !== null ? trim(strip_tags((string) $notes)) : $lockedApp->admin_notes,
                'reviewed_by' => $request->user()->id,
                'reviewed_at' => now(),
            ]);

            return [
                'application' => $lockedApp->fresh()->load(['requestedClass:id,name', 'reviewer:id,firstname,lastname']),
                'credentials' => [
                    'student' => [
                        'id'       => $student->id,
                        'email'    => $student->email,
                        'password' => $studentTempPassword,
                        'created'  => true,
                    ],
                    'parent' => [
                        'id'       => $parent->id,
                        'email'    => $parent->email,
                        'password' => $parentTempPassword, // null when existing parent account was linked
                        'created'  => $parentCreated,
                    ],
                ],
            ];
        });

        return response()->json([
            'message'     => $result['credentials']['parent']['created']
                ? 'Dossier validé ! Les comptes Élève et Parent ont été créés.'
                : 'Dossier validé ! Le compte Élève a été créé et rattaché au compte Parent existant.',
            'data'        => $result['application'],
            'credentials' => $result['credentials'],
        ]);
    }

    /**
     * Reject an application with optional French admin notes.
     */
    public function reject(Request $request, RegistrationApplication $application)
    {
        if ($application->status === RegistrationApplication::STATUS_APPROVED) {
            return response()->json([
                'message' => 'Impossible de refuser un dossier déjà validé.',
            ], 409);
        }

        $data = $request->validate([
            'admin_notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $application->update([
            'status'      => RegistrationApplication::STATUS_REJECTED,
            'admin_notes' => isset($data['admin_notes']) ? trim(strip_tags($data['admin_notes'])) : null,
            'reviewed_by' => $request->user()->id,
            'reviewed_at' => now(),
        ]);

        return response()->json([
            'message' => 'Dossier refusé.',
            'data'    => $application->fresh()->load(['requestedClass:id,name', 'reviewer:id,firstname,lastname']),
        ]);
    }
}
