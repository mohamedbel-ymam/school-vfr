<?php

namespace App\Http\Controllers\Api\Registration;

use App\Http\Controllers\Controller;
use App\Http\Requests\Registration\SubmitRegistrationApplicationRequest;
use App\Models\Degree;
use App\Models\EligibleStudentWhitelist;
use App\Models\RegistrationApplication;
use App\Models\RegistrationPeriod;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class PublicRegistrationController extends Controller
{
    /**
     * Public status check: returns active open period + allowed classes,
     * or closed status with next upcoming opening dates.
     */
    public function status()
    {
        $active = RegistrationPeriod::currentlyOpen()->first();

        if (!$active) {
            $next = RegistrationPeriod::nextUpcoming();

            return response()->json([
                'open'        => false,
                'message'     => $this->closedMessage($next),
                'next_period' => $next ? [
                    'title'         => $next->title,
                    'academic_year' => $next->academic_year,
                    'starts_at'     => $next->starts_at?->toIso8601String(),
                    'ends_at'       => $next->ends_at?->toIso8601String(),
                ] : null,
                'server_time' => now()->toIso8601String(),
            ]);
        }

        $allowedIds = is_array($active->allowed_levels) && count($active->allowed_levels) > 0
            ? array_map('intval', $active->allowed_levels)
            : null;

        $classesQuery = Degree::query()->orderBy('name');
        if ($allowedIds !== null) {
            $classesQuery->whereIn('id', $allowedIds);
        }

        return response()->json([
            'open'        => true,
            'period'      => [
                'id'                        => $active->id,
                'academic_year'             => $active->academic_year,
                'title'                     => $active->title,
                'starts_at'                 => $active->starts_at?->toIso8601String(),
                'ends_at'                   => $active->ends_at?->toIso8601String(),
                'require_pre_authorization' => $active->require_pre_authorization,
                'max_capacity_per_class'    => $active->max_capacity_per_class,
                'instructions_fr'           => $active->instructions_fr,
            ],
            'classes'     => $classesQuery->get(['id', 'name', 'slug']),
            'server_time' => now()->toIso8601String(),
        ]);
    }

    /**
     * Step 1: Verify student eligibility (student_code + last_name if whitelist is required).
     */
    public function verifyEligibility(Request $request)
    {
        $period = RegistrationPeriod::currentlyOpen()->first();
        if (!$period) {
            return $this->closedResponse();
        }

        $data = $request->validate([
            'student_code' => ['required', 'string', 'min:2', 'max:60'],
            'last_name'    => ['nullable', 'string', 'max:120'],
        ]);

        $code = strtoupper(trim($data['student_code']));
        $lastName = mb_strtolower(trim((string) ($data['last_name'] ?? '')));

        // Reject if an active (non-rejected) pre-registration already exists for this code in this period
        $existing = RegistrationApplication::query()
            ->where('period_id', $period->id)
            ->whereRaw('UPPER(student_code) = ?', [$code])
            ->whereIn('status', [
                RegistrationApplication::STATUS_PENDING,
                RegistrationApplication::STATUS_TEST_SCHEDULED,
                RegistrationApplication::STATUS_TEST_PASSED,
                RegistrationApplication::STATUS_APPROVED,
            ])
            ->first();

        if ($existing) {
            return response()->json([
                'eligible' => false,
                'message'  => "Une demande de préinscription est déjà enregistrée pour ce code élève. Utilisez la page de suivi avec votre numéro de référence.",
            ], 422);
        }

        if ($period->require_pre_authorization) {
            if ($lastName === '') {
                return response()->json([
                    'eligible' => false,
                    'message'  => 'Veuillez renseigner votre nom de famille pour vérifier votre éligibilité.',
                ], 422);
            }

            $entry = EligibleStudentWhitelist::query()
                ->where('period_id', $period->id)
                ->whereRaw('UPPER(student_code) = ?', [$code])
                ->first();

            if (!$entry || mb_strtolower(trim($entry->last_name)) !== $lastName) {
                return response()->json([
                    'eligible' => false,
                    'message'  => "Ce code élève et ce nom de famille ne figurent pas dans la liste des élèves pré-autorisés pour cette session.",
                ], 403);
            }

            if ($entry->is_used) {
                return response()->json([
                    'eligible' => false,
                    'message'  => "Ce code élève a déjà été utilisé pour une inscription validée.",
                ], 409);
            }

            return response()->json([
                'eligible' => true,
                'message'  => 'Éligibilité confirmée ! Vous pouvez compléter votre dossier.',
                'prefill'  => [
                    'student_code'    => $entry->student_code,
                    'first_name'      => $entry->first_name,
                    'last_name'       => $entry->last_name,
                    'target_class_id' => $entry->target_class_id,
                ],
            ]);
        }

        return response()->json([
            'eligible' => true,
            'message'  => 'Code accepté. Vous pouvez poursuivre votre inscription.',
            'prefill'  => [
                'student_code' => $code,
            ],
        ]);
    }

    /**
     * Final Step: Submit registration application + store private documents.
     */
    public function apply(SubmitRegistrationApplicationRequest $request)
    {
        $period = RegistrationPeriod::currentlyOpen()->first();
        if (!$period) {
            return $this->closedResponse();
        }

        $data = $request->validated();
        $code = strtoupper(trim($data['student_code']));
        $classId = (int) $data['requested_class_id'];

        // 1. Validate allowed class level
        if (is_array($period->allowed_levels) && count($period->allowed_levels) > 0) {
            $allowed = array_map('intval', $period->allowed_levels);
            if (!in_array($classId, $allowed, true)) {
                return response()->json([
                    'message' => "La classe sélectionnée n'est pas ouverte aux inscriptions pour cette session.",
                    'errors'  => ['requested_class_id' => ["Classe non autorisée pour cette période."]],
                ], 422);
            }
        }

        // 2-4 + Create atomically inside a DB transaction with row locks to prevent TOCTOU races
        $txResult = DB::transaction(function () use ($period, $data, $code, $classId, $request) {
            // Serialize concurrent applications targeting the same class
            Degree::query()->whereKey($classId)->lockForUpdate()->firstOrFail();

            // 2. Prevent duplicate active application for same code in this period
            $dup = RegistrationApplication::query()
                ->where('period_id', $period->id)
                ->whereRaw('UPPER(student_code) = ?', [$code])
                ->whereIn('status', [
                    RegistrationApplication::STATUS_PENDING,
                    RegistrationApplication::STATUS_TEST_SCHEDULED,
                    RegistrationApplication::STATUS_TEST_PASSED,
                    RegistrationApplication::STATUS_APPROVED,
                ])
                ->lockForUpdate()
                ->first();

            if ($dup) {
                return response()->json([
                    'message' => "Un dossier de préinscription existe déjà pour ce code élève. Utilisez la page de suivi avec votre numéro de référence.",
                    'errors'  => ['student_code' => ['Code élève déjà préinscrit pour cette session.']],
                ], 422);
            }

            // 3. Whitelist check when pre-authorization is required
            if ($period->require_pre_authorization) {
                $entry = EligibleStudentWhitelist::query()
                    ->where('period_id', $period->id)
                    ->whereRaw('UPPER(student_code) = ?', [$code])
                    ->lockForUpdate()
                    ->first();

                if (
                    !$entry
                    || mb_strtolower(trim($entry->last_name)) !== mb_strtolower(trim($data['last_name']))
                ) {
                    return response()->json([
                        'message' => "Accès refusé : votre code élève ou nom de famille ne correspond pas à la liste des élèves pré-autorisés.",
                    ], 403);
                }

                if ($entry->is_used) {
                    return response()->json([
                        'message' => "Ce code élève a déjà été utilisé.",
                    ], 409);
                }

                if ($entry->target_class_id !== null && (int) $entry->target_class_id !== $classId) {
                    return response()->json([
                        'message' => "Votre pré-autorisation correspond uniquement à la classe qui vous a été assignée.",
                        'errors'  => ['requested_class_id' => ['Classe différente de celle pré-autorisée.']],
                    ], 422);
                }
            }

            // 4. Capacity check per class (counts pending + test_scheduled + test_passed!)
            if ($period->max_capacity_per_class !== null) {
                $enrolledCount = User::query()
                    ->where('role', 'student')
                    ->where('degree_id', $classId)
                    ->count();
                $activeApps = RegistrationApplication::query()
                    ->where('period_id', $period->id)
                    ->where('requested_class_id', $classId)
                    ->whereIn('status', [
                        RegistrationApplication::STATUS_PENDING,
                        RegistrationApplication::STATUS_TEST_SCHEDULED,
                        RegistrationApplication::STATUS_TEST_PASSED,
                    ])
                    ->lockForUpdate()
                    ->count();

                if (($enrolledCount + $activeApps) >= $period->max_capacity_per_class) {
                    return response()->json([
                        'message' => "Cette classe a atteint sa capacité maximale d'inscription pour cette session.",
                        'errors'  => ['requested_class_id' => ['Capacité maximale atteinte pour cette classe.']],
                    ], 422);
                }
            }

            // 5. Store uploaded documents strictly in PRIVATE storage (storage/app/private/registrations/{period_id})
            $storedDocs = [];
            $files = $request->file('documents', []);
            $labels = $request->input('document_labels', []);
            if (is_array($files)) {
                foreach ($files as $idx => $file) {
                    if (!$file || !$file->isValid()) {
                        continue;
                    }
                    $path = Storage::disk('local')->putFile('registrations/' . $period->id, $file);
                    $storedDocs[] = [
                        'label'         => trim(strip_tags((string) ($labels[$idx] ?? 'Pièce justificative ' . ($idx + 1)))),
                        'path'          => $path,
                        'original_name' => basename((string) $file->getClientOriginalName()),
                        'mime'          => (string) $file->getMimeType(),
                        'size'          => (int) $file->getSize(),
                    ];
                }
            }

            $application = RegistrationApplication::create([
                'period_id'          => $period->id,
                'reference_number'   => RegistrationApplication::generateReferenceNumber($period->academic_year),
                'student_code'       => $code,
                'first_name'         => trim(strip_tags($data['first_name'])),
                'last_name'          => trim(strip_tags($data['last_name'])),
                'date_of_birth'      => $data['date_of_birth'],
                'gender'             => $data['gender'],
                'email'              => strtolower(trim($data['email'])),
                'phone'              => isset($data['phone']) ? trim($data['phone']) : null,
                'address'            => isset($data['address']) ? trim(strip_tags($data['address'])) : null,
                'requested_class_id' => $classId,
                'parent_first_name'  => trim(strip_tags($data['parent_first_name'])),
                'parent_last_name'   => trim(strip_tags($data['parent_last_name'])),
                'parent_email'       => strtolower(trim($data['parent_email'])),
                'parent_phone'       => trim($data['parent_phone']),
                'documents'          => $storedDocs,
                'status'             => RegistrationApplication::STATUS_PENDING,
            ])->load('requestedClass:id,name');

            return response()->json([
                'message' => 'Votre demande de préinscription a bien été enregistrée ! Conservez votre numéro de suivi pour connaître la date du test d\'admission.',
                'data'    => [
                    'reference_number' => $application->reference_number,
                    'student_code'     => $application->student_code,
                    'student_name'     => $application->first_name . ' ' . $application->last_name,
                    'requested_class'  => $application->requestedClass?->name,
                    'academic_year'    => $period->academic_year,
                    'status'           => $application->status,
                    'documents_count'  => count($storedDocs),
                    'submitted_at'     => $application->created_at?->toIso8601String(),
                ],
            ], 201);
        });

        return $txResult;
    }

    /**
     * Public status lookup by reference_number + student_code.
     */
    public function track(Request $request)
    {
        $data = $request->validate([
            'reference_number' => ['required', 'string', 'max:40'],
            'student_code'     => ['required', 'string', 'max:60'],
        ]);

        $ref = strtoupper(trim($data['reference_number']));
        $code = strtoupper(trim($data['student_code']));

        $app = RegistrationApplication::query()
            ->whereRaw('UPPER(reference_number) = ?', [$ref])
            ->whereRaw('UPPER(student_code) = ?', [$code])
            ->with(['requestedClass:id,name', 'period:id,academic_year,title'])
            ->first();

        if (!$app) {
            return response()->json([
                'message' => "Aucun dossier de préinscription ne correspond à cette référence et ce code élève.",
            ], 404);
        }

        $statusLabels = [
            'pending'        => "Préinscription enregistrée — En attente de convocation au test",
            'test_scheduled' => "Convoqué au test d'admission",
            'test_passed'    => "Test d'admission réussi — En attente de confirmation définitive",
            'approved'       => "Admis — Ajouté à la liste des élèves",
            'rejected'       => "Non retenu / Refusé",
        ];

        return response()->json([
            'data' => [
                'reference_number' => $app->reference_number,
                'student_name'     => $app->first_name . ' ' . $app->last_name,
                'requested_class'  => $app->requestedClass?->name,
                'academic_year'    => $app->period?->academic_year,
                'period_title'     => $app->period?->title,
                'status'           => $app->status,
                'status_label'     => $statusLabels[$app->status] ?? $app->status,
                'test_date'        => $app->test_date?->toIso8601String(),
                'test_location'    => $app->test_location,
                'test_score'       => $app->test_score,
                'test_passed'      => $app->test_passed,
                'submitted_at'     => $app->created_at?->toIso8601String(),
                'reviewed_at'      => $app->reviewed_at?->toIso8601String(),
            ],
        ]);
    }

    private function closedMessage(?RegistrationPeriod $next): string
    {
        if ($next && $next->starts_at) {
            $openDate = $next->starts_at->format('d/m/Y à H:i');
            return "Les préinscriptions en ligne sont actuellement fermées. Prochaine ouverture ({$next->title}) prévue le {$openDate}.";
        }
        return "Les préinscriptions en ligne sont actuellement fermées. Aucune session n'est ouverte pour le moment.";
    }

    private function closedResponse()
    {
        $next = RegistrationPeriod::nextUpcoming();

        return response()->json([
            'message'     => $this->closedMessage($next),
            'next_period' => $next ? [
                'title'         => $next->title,
                'academic_year' => $next->academic_year,
                'starts_at'     => $next->starts_at?->toIso8601String(),
                'ends_at'       => $next->ends_at?->toIso8601String(),
            ] : null,
        ], 403);
    }
}
