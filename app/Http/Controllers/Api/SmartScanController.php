<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\SmartScan\AnalyzeDocumentRequest;
use App\Http\Requests\SmartScan\CommitAbsencesRequest;
use App\Http\Requests\SmartScan\CommitEvaluationsRequest;
use App\Http\Requests\SmartScan\CommitGradesRequest;
use App\Models\Degree;
use App\Models\Group;
use App\Models\Subject;
use App\Models\User;
use App\Services\SmartScan\DocumentScanService;
use App\Services\SmartScan\SmartScanCommitService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use InvalidArgumentException;
use RuntimeException;

class SmartScanController extends Controller
{
    public function __construct(
        protected DocumentScanService $scanService,
        protected SmartScanCommitService $commitService,
    ) {}

    /**
     * Load context dropdowns (degrees, groups, subjects, teachers, and optional weekly sessions preview).
     */
    public function context(Request $request): JsonResponse
    {
        abort_unless($request->user()?->isAdminOrSuperAdmin(), 403, 'Accès réservé aux administrateurs.');

        $degrees = Degree::query()
            ->orderBy('name')
            ->get(['id', 'name', 'slug']);

        $groups = Group::query()
            ->orderBy('name')
            ->get(['id', 'degree_id', 'name', 'slug']);

        $subjects = Subject::query()
            ->orderBy('name')
            ->get(['id', 'name']);

        $teachers = User::query()
            ->where(function ($q) {
                $q->where('role', 'teacher')
                    ->orWhereHas('roles', fn ($r) => $r->where('name', 'teacher'));
            })
            ->with('subject:id,name')
            ->orderBy('lastname')
            ->orderBy('firstname')
            ->get(['id', 'firstname', 'lastname', 'subject_id'])
            ->map(fn (User $t) => [
                'id'           => (int) $t->id,
                'full_name'    => trim("{$t->firstname} {$t->lastname}"),
                'subject_id'   => $t->subject_id ? (int) $t->subject_id : null,
                'subject_name' => $t->subject?->name,
            ])
            ->values();

        $sessions = [];
        if ($request->filled('degree_id')) {
            $week = (int) $request->integer('week_number', (int) now()->isoWeek());
            $year = (int) $request->integer('year', (int) now()->isoWeekYear());
            $groupId = $request->filled('group_id') ? (int) $request->integer('group_id') : null;

            $sessions = $this->scanService->readWeeklySessionsPreview(
                (int) $request->integer('degree_id'),
                $week,
                $year,
                $groupId
            );
        }

        $driver = strtolower((string) config('services.smart_scan.driver', 'gemini'));
        $geminiConfigured = trim((string) config('services.smart_scan.gemini.api_key', '')) !== '';

        return response()->json([
            'provider'          => $driver,
            'gemini_configured' => $geminiConfigured,
            'model'             => config('services.smart_scan.gemini.model', 'gemini-2.5-flash'),
            'max_mb'            => (int) config('services.smart_scan.max_mb', 12),
            'degrees'           => $degrees,
            'groups'            => $groups,
            'subjects'          => $subjects,
            'teachers'          => $teachers,
            'sessions'          => $sessions,
        ]);
    }

    /**
     * Analyze a paper document via multimodal Vision AI.
     * NEVER persists extracted data directly to DB; returns structured preview for interactive validation.
     */
    public function analyze(AnalyzeDocumentRequest $request): JsonResponse
    {
        $validated = $request->validated();

        try {
            $result = $this->scanService->analyze(
                $validated['document_type'],
                $request->file('file'),
                $validated
            );

            return response()->json([
                'success' => true,
                'data'    => $result,
            ]);
        } catch (InvalidArgumentException $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], 422);
        } catch (RuntimeException $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], 422);
        } catch (\Throwable $e) {
            Log::error('SmartScan unexpected analysis error', [
                'type'  => $validated['document_type'] ?? null,
                'error' => $e->getMessage(),
            ]);

            return response()->json([
                'success' => false,
                'message' => "Une erreur technique est survenue lors de l'analyse du document.",
            ], 500);
        }
    }

    /**
     * Final transactional commit for validated attendance records.
     */
    public function commitAbsences(CommitAbsencesRequest $request): JsonResponse
    {
        try {
            $stats = $this->commitService->commitAbsences($request->validated(), $request->user());

            return response()->json([
                'success' => true,
                'message' => "Feuille d'absences enregistrée : {$stats['saved_count']} présences/absences sauvegardées pour {$stats['students_count']} élève(s).",
                'stats'   => $stats,
            ]);
        } catch (InvalidArgumentException $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], 422);
        }
    }

    /**
     * Final transactional commit for validated grades (replaces duplicates on same exam_key).
     */
    public function commitGrades(CommitGradesRequest $request): JsonResponse
    {
        try {
            $stats = $this->commitService->commitGrades($request->validated(), $request->user());

            return response()->json([
                'success' => true,
                'message' => "Feuille de notes enregistrée : {$stats['created']} créée(s), {$stats['updated']} mise(s) à jour.",
                'stats'   => $stats,
            ]);
        } catch (InvalidArgumentException $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], 422);
        }
    }

    /**
     * Final transactional commit for validated teacher/admin evaluations (`student_ratings`).
     */
    public function commitEvaluations(CommitEvaluationsRequest $request): JsonResponse
    {
        try {
            $stats = $this->commitService->commitEvaluations($request->validated(), $request->user());

            return response()->json([
                'success' => true,
                'message' => "Évaluations enregistrées : {$stats['created']} créée(s), {$stats['updated']} mise(s) à jour (période {$stats['period']}).",
                'stats'   => $stats,
            ]);
        } catch (InvalidArgumentException $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], 422);
        }
    }
}
