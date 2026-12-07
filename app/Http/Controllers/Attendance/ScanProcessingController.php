<?php

namespace App\Http\Controllers\Attendance;

use App\Http\Controllers\Controller;
use App\Models\AttendanceRecord;
use App\Models\AttendanceSession;
use App\Models\AttendanceStat;
use App\Services\Attendance\SheetOmrService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class ScanProcessingController extends Controller
{
    public function __construct(
        protected SheetOmrService $omrService
    ) {}

    /**
     * Upload and analyze a weekly paper attendance scan (Admin only).
     */
    public function uploadScan(Request $request)
    {
        abort_unless($request->user()?->isAdminOrSuperAdmin(), 403, 'Accès réservé aux administrateurs.');

        $request->validate([
            'scan_file'   => ['required', 'file', 'mimes:jpeg,png,jpg,webp,pdf', 'max:20480'],
            'degree_id'   => ['nullable', 'integer', 'exists:degrees,id'],
            'week_number' => ['nullable', 'integer', 'min:1', 'max:53'],
            'year'        => ['nullable', 'integer', 'min:2020', 'max:2035'],
            'qr_data'     => ['nullable', 'string', 'max:2000'],
        ]);

        $file = $request->file('scan_file');
        // Derive safe extension from validated MIME type, not client filename
        $ext = strtolower($file->extension() ?: 'png');
        $filename = 'scan_' . date('Ymd_His') . '_' . Str::random(12) . '.' . $ext;

        $path = $file->storeAs('attendance_scans', $filename, 'public');
        $fullPath = Storage::disk('public')->path($path);
        $publicUrl = asset('storage/' . $path);

        $degreeId   = $request->filled('degree_id') ? (int) $request->degree_id : null;
        $weekNumber = $request->filled('week_number') ? (int) $request->week_number : null;
        $year       = $request->filled('year') ? (int) $request->year : null;

        if ($request->filled('qr_data')) {
            try {
                $decoded = json_decode($request->qr_data, true);
                if (is_array($decoded)) {
                    $degreeId   = $degreeId ?: (isset($decoded['classe_id']) ? (int) $decoded['classe_id'] : null);
                    $weekNumber = $weekNumber ?: (isset($decoded['semaine_num']) ? (int) $decoded['semaine_num'] : null);
                    $year       = $year ?: (isset($decoded['annee']) ? (int) $decoded['annee'] : null);
                }
            } catch (\Throwable $e) {
                // Ignore malformed QR payload
            }
        }

        try {
            $analysis = $this->omrService->processScan(
                $fullPath,
                $degreeId,
                $weekNumber,
                $year,
                $publicUrl
            );

            return response()->json([
                'success' => true,
                'scan'    => [
                    'filename'   => $filename,
                    'public_url' => $publicUrl,
                    'path'       => $path,
                ],
                'data'    => $analysis,
            ]);
        } catch (\Throwable $e) {
            Log::warning('Attendance scan analysis failed', ['error' => $e->getMessage()]);

            return response()->json([
                'success' => false,
                'message' => "Erreur lors de l'analyse de l'image. Vérifiez le format et la résolution du scan.",
                'scan'    => [
                    'public_url' => $publicUrl,
                ],
            ], 422);
        }
    }

    /**
     * Validate and persist the verified attendance matrix to database (Admin only).
     * Batched with upsert() + aggregated stats sync to eliminate N+1 loops.
     */
    public function confirmScan(Request $request)
    {
        abort_unless($request->user()?->isAdminOrSuperAdmin(), 403, 'Accès réservé aux administrateurs.');

        $validated = $request->validate([
            'records'              => ['required', 'array', 'min:1', 'max:2000'],
            'records.*.student_id' => ['required', 'integer', 'exists:users,id'],
            'records.*.session_id' => ['required', 'integer', 'exists:attendance_sessions,id'],
            'records.*.status'     => ['required', 'string', 'in:present,absent,retard,presence,absence,absence_justifiee'],
        ]);

        $markedBy = $request->user()?->id;
        $now = now();

        $sessionIds = collect($validated['records'])->pluck('session_id')->unique()->all();
        $sessions = AttendanceSession::whereIn('id', $sessionIds)->get(['id', 'session_date'])->keyBy('id');

        $rowsToUpsert = [];
        $affectedStudentIds = [];

        foreach ($validated['records'] as $item) {
            $session = $sessions->get($item['session_id']);
            if (!$session) {
                continue;
            }

            $studentId = (int) $item['student_id'];
            $affectedStudentIds[$studentId] = true;

            $rawStatus = strtolower(trim($item['status']));
            $status = match ($rawStatus) {
                'presence', 'present' => 'present',
                'absence', 'absent'   => 'absent',
                'retard', 'late'      => 'retard',
                'absence_justifiee'   => 'absence_justifiee',
                default               => 'present',
            };

            $key = $session->id . ':' . $studentId;
            $rowsToUpsert[$key] = [
                'attendance_session_id' => $session->id,
                'student_id'            => $studentId,
                'status'                => $status,
                'date'                  => $session->session_date,
                'marked_by'             => $markedBy,
                'marked_at'             => $now,
                'created_at'            => $now,
                'updated_at'            => $now,
            ];
        }

        $savedCount = count($rowsToUpsert);

        DB::transaction(function () use ($rowsToUpsert, $affectedStudentIds) {
            if (!empty($rowsToUpsert)) {
                AttendanceRecord::upsert(
                    array_values($rowsToUpsert),
                    ['attendance_session_id', 'student_id'],
                    ['status', 'date', 'marked_by', 'marked_at', 'updated_at']
                );
            }

            $this->syncAttendanceStats(array_keys($affectedStudentIds));
        });

        return response()->json([
            'success'     => true,
            'message'     => "Émargement validé avec succès. {$savedCount} fiches d'assiduité enregistrées.",
            'saved_count' => $savedCount,
        ]);
    }

    /**
     * Recalculate attendance stats counters in a single GROUP BY query + single upsert.
     */
    protected function syncAttendanceStats(array $studentIds): void
    {
        if (empty($studentIds)) {
            return;
        }

        $aggregates = AttendanceRecord::query()
            ->whereIn('student_id', $studentIds)
            ->selectRaw("
                student_id,
                SUM(CASE WHEN status IN ('absent', 'absence') THEN 1 ELSE 0 END) as absences,
                SUM(CASE WHEN status = 'absence_justifiee' THEN 1 ELSE 0 END) as justified_absences,
                SUM(CASE WHEN status IN ('present', 'presence', 'retard') THEN 1 ELSE 0 END) as presences
            ")
            ->groupBy('student_id')
            ->get()
            ->keyBy('student_id');

        $now = now();
        $statRows = [];

        foreach ($studentIds as $sId) {
            $agg = $aggregates->get($sId);
            $statRows[] = [
                'student_id'         => $sId,
                'scope'              => 'overall',
                'period_key'         => 'overall',
                'absences'           => (int) ($agg->absences ?? 0),
                'justified_absences' => (int) ($agg->justified_absences ?? 0),
                'presences'          => (int) ($agg->presences ?? 0),
                'created_at'         => $now,
                'updated_at'         => $now,
            ];
        }

        AttendanceStat::upsert(
            $statRows,
            ['student_id', 'scope', 'period_key'],
            ['absences', 'justified_absences', 'presences', 'updated_at']
        );
    }
}
