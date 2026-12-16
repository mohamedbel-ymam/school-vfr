<?php

namespace App\Services\SmartScan;

use App\Models\AttendanceRecord;
use App\Models\AttendanceSession;
use App\Models\AttendanceStat;
use App\Models\Grade;
use App\Models\StudentRating;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

class SmartScanCommitService
{
    /**
     * Transactional batch upsert for validated attendance rows.
     * Replaces existing status when the same (session, student) already exists.
     *
     * @param  array<string, mixed> $payload
     * @return array<string, mixed>
     */
    public function commitAbsences(array $payload, User $actor): array
    {
        $degreeId   = (int) $payload['degree_id'];
        $groupId    = !empty($payload['group_id']) ? (int) $payload['group_id'] : null;
        $weekNumber = (int) ($payload['week_number'] ?? now()->isoWeek());
        $year       = (int) ($payload['year'] ?? now()->isoWeekYear());
        $records    = $payload['records'] ?? [];

        $studentIds = collect($records)->pluck('student_id')->map(fn ($id) => (int) $id)->unique()->values()->all();
        $this->assertAllAreStudents($studentIds);

        $now = now();

        return DB::transaction(function () use ($degreeId, $groupId, $weekNumber, $year, $records, $actor, $now) {
            // Cache existing sessions referenced by ID
            $sessionIds = collect($records)
                ->pluck('session_id')
                ->filter()
                ->map(fn ($id) => (int) $id)
                ->unique()
                ->all();

            $sessionsById = !empty($sessionIds)
                ? AttendanceSession::whereIn('id', $sessionIds)->get()->keyBy('id')
                : collect();

            $resolvedVirtualSessions = [];
            $rowsToUpsert = [];
            $affectedStudentIds = [];

            foreach ($records as $item) {
                $status = $this->normalizeAttendanceStatus((string) ($item['status'] ?? 'not_marked'));
                if ($status === 'not_marked') {
                    continue;
                }

                $session = null;
                if (!empty($item['session_id'])) {
                    $session = $sessionsById->get((int) $item['session_id']);
                }

                // Materialize virtual/new session from date + start_time when no session_id existed during preview
                if (!$session && !empty($item['session_date'])) {
                    $dateStr   = Carbon::parse($item['session_date'])->toDateString();
                    $startTime = $this->formatTime($item['start_time'] ?? '08:00');
                    $endTime   = $this->formatTime($item['end_time'] ?? '09:30');
                    $subjectId = !empty($item['subject_id']) ? (int) $item['subject_id'] : null;

                    $vKey = "{$degreeId}|{$groupId}|{$dateStr}|{$startTime}|{$subjectId}";
                    if (!isset($resolvedVirtualSessions[$vKey])) {
                        $resolvedVirtualSessions[$vKey] = AttendanceSession::firstOrCreate(
                            [
                                'degree_id'    => $degreeId,
                                'session_date' => $dateStr,
                                'start_time'   => $startTime,
                                'subject_id'   => $subjectId,
                            ],
                            [
                                'group_id'     => $groupId,
                                'teacher_id'   => !empty($item['teacher_id']) ? (int) $item['teacher_id'] : null,
                                'timetable_id' => !empty($item['timetable_id']) ? (int) $item['timetable_id'] : null,
                                'end_time'     => $endTime,
                                'session_type' => 'regular',
                                'week_number'  => $weekNumber,
                                'year'         => $year,
                                'title'        => isset($item['title']) ? mb_substr(trim((string) $item['title']), 0, 255) : null,
                                'status'       => 'completed',
                            ]
                        );
                    }
                    $session = $resolvedVirtualSessions[$vKey];
                }

                if (!$session) {
                    continue;
                }

                $studentId = (int) $item['student_id'];
                $affectedStudentIds[$studentId] = true;

                $key = $session->id . ':' . $studentId;
                $rowsToUpsert[$key] = [
                    'attendance_session_id' => $session->id,
                    'student_id'            => $studentId,
                    'status'                => $status,
                    'date'                  => $session->session_date instanceof Carbon
                        ? $session->session_date->toDateString()
                        : (string) $session->session_date,
                    'marked_by'             => $actor->id,
                    'marked_at'             => $now,
                    'created_at'            => $now,
                    'updated_at'            => $now,
                ];
            }

            if (empty($rowsToUpsert)) {
                throw new InvalidArgumentException("Aucune ligne d'assiduité valide à enregistrer.");
            }

            AttendanceRecord::upsert(
                array_values($rowsToUpsert),
                ['attendance_session_id', 'student_id'],
                ['status', 'date', 'marked_by', 'marked_at', 'updated_at']
            );

            $this->syncAttendanceStats(array_keys($affectedStudentIds));

            return [
                'saved_count'    => count($rowsToUpsert),
                'students_count' => count($affectedStudentIds),
            ];
        });
    }

    /**
     * Transactional batch upsert for validated grade rows.
     * Replaces existing grades matching the exact same `exam_key` (same sheet / same date).
     *
     * @param  array<string, mixed> $payload
     * @return array<string, mixed>
     */
    public function commitGrades(array $payload, User $actor): array
    {
        $subjectId = (int) $payload['subject_id'];
        $teacherId = !empty($payload['teacher_id']) ? (int) $payload['teacher_id'] : null;
        $term      = trim((string) ($payload['term'] ?? 'S1'));
        $examType  = trim((string) ($payload['exam_type'] ?? 'Exam'));
        $title     = isset($payload['title']) && trim((string) $payload['title']) !== ''
            ? mb_substr(trim((string) $payload['title']), 0, 80)
            : null;
        $gradedAt  = !empty($payload['graded_at'])
            ? Carbon::parse($payload['graded_at'])->toDateString()
            : now()->toDateString();
        $defaultMaxScore = (float) ($payload['max_score'] ?? 20);

        $rows = array_values(array_filter(
            $payload['rows'] ?? [],
            fn (array $r) => empty($r['is_absent']) && empty($r['skip'])
        ));

        if (empty($rows)) {
            throw new InvalidArgumentException("Aucune note valide à enregistrer.");
        }

        $studentIds = collect($rows)->pluck('student_id')->map(fn ($id) => (int) $id)->unique()->values()->all();
        $this->assertAllAreStudents($studentIds);

        return DB::transaction(function () use (
            $rows,
            $subjectId,
            $teacherId,
            $term,
            $examType,
            $title,
            $gradedAt,
            $defaultMaxScore,
            $actor
        ) {
            $created = 0;
            $updated = 0;

            foreach ($rows as $row) {
                $studentId = (int) $row['student_id'];
                $maxScore  = isset($row['max_score']) && is_numeric($row['max_score'])
                    ? round((float) $row['max_score'], 2)
                    : round($defaultMaxScore, 2);
                $score     = round((float) $row['score'], 2);

                if ($score < 0 || $score > $maxScore) {
                    throw new InvalidArgumentException("La note ({$score}) dépasse le barème maximal ({$maxScore}) pour l'élève #{$studentId}.");
                }

                // Exact same key formula as Grade::booted() so re-scanning the same sheet replaces cleanly
                $examKey = hash('sha256', implode('|', [
                    $studentId,
                    $subjectId,
                    $term,
                    $examType,
                    $title ?? '',
                    $gradedAt,
                ]));

                $existing = Grade::where('exam_key', $examKey)->first();

                $attributes = [
                    'student_id' => $studentId,
                    'subject_id' => $subjectId,
                    'entered_by' => $actor->id,
                    'teacher_id' => $teacherId,
                    'term'       => $term,
                    'exam_type'  => $examType,
                    'title'      => $title,
                    'score'      => $score,
                    'max_score'  => $maxScore,
                    'graded_at'  => $gradedAt,
                    'comment'    => isset($row['comment']) && trim((string) $row['comment']) !== ''
                        ? trim((string) $row['comment'])
                        : null,
                ];

                if ($existing) {
                    $existing->update($attributes);
                    $updated++;
                } else {
                    Grade::create($attributes);
                    $created++;
                }
            }

            return [
                'saved_count' => $created + $updated,
                'created'     => $created,
                'updated'     => $updated,
            ];
        });
    }

    /**
     * Transactional batch upsert for validated teacher/admin evaluations (`student_ratings`).
     * Attributed to the selected teacher (`rater_role = 'teacher'`, `rater_id = teacher_id`)
     * so each professor's stars + text appreciation are visible to both the student and parent.
     *
     * @param  array<string, mixed> $payload
     * @return array<string, mixed>
     */
    public function commitEvaluations(array $payload, User $actor): array
    {
        $term      = trim((string) ($payload['term'] ?? 'S1'));
        $ratedAt   = !empty($payload['rated_at'])
            ? Carbon::parse($payload['rated_at'])->toDateString()
            : now()->toDateString();
        $period    = Carbon::parse($ratedAt)->format('Y-m');
        $raterRole = ($payload['rater_role'] ?? 'teacher') === 'admin' ? 'admin' : 'teacher';

        if ($raterRole === 'teacher') {
            $raterId = (int) ($payload['teacher_id'] ?? 0);
            $teacher = User::find($raterId);
            if (!$teacher || !$teacher->isTeacher()) {
                throw new InvalidArgumentException("Veuillez sélectionner un enseignant valide pour attribuer l'évaluation.");
            }
        } else {
            $raterId = (int) $actor->id;
        }

        $rows = array_values(array_filter(
            $payload['rows'] ?? [],
            fn (array $r) => empty($r['skip'])
        ));

        if (empty($rows)) {
            throw new InvalidArgumentException("Aucune évaluation valide à enregistrer.");
        }

        $studentIds = collect($rows)->pluck('student_id')->map(fn ($id) => (int) $id)->unique()->values()->all();
        $this->assertAllAreStudents($studentIds);

        return DB::transaction(function () use ($rows, $raterId, $raterRole, $term, $period, $ratedAt) {
            $created = 0;
            $updated = 0;

            foreach ($rows as $row) {
                $studentId = (int) $row['student_id'];
                $stars     = max(1, min(5, (int) $row['stars']));
                $comment   = isset($row['comment']) && trim((string) $row['comment']) !== ''
                    ? trim((string) $row['comment'])
                    : null;

                $rating = StudentRating::updateOrCreate(
                    [
                        'student_id' => $studentId,
                        'rater_id'   => $raterId,
                        'rater_role' => $raterRole,
                        'term'       => $term,
                        'period'     => $period,
                    ],
                    [
                        'stars'    => $stars,
                        'rated_at' => $ratedAt,
                        'comment'  => $comment,
                    ]
                );

                if ($rating->wasRecentlyCreated) {
                    $created++;
                } else {
                    $updated++;
                }
            }

            return [
                'saved_count' => $created + $updated,
                'created'     => $created,
                'updated'     => $updated,
                'period'      => $period,
                'rater_id'    => $raterId,
                'rater_role'  => $raterRole,
            ];
        });
    }

    /**
     * @param  array<int, int> $studentIds
     */
    protected function assertAllAreStudents(array $studentIds): void
    {
        if (empty($studentIds)) {
            return;
        }

        $users = User::whereIn('id', $studentIds)->get();
        if ($users->count() !== count($studentIds)) {
            throw new InvalidArgumentException("Un ou plusieurs élèves sélectionnés sont introuvables.");
        }

        foreach ($users as $u) {
            if (!$u->isStudent()) {
                throw new InvalidArgumentException("L'utilisateur #{$u->id} ({$u->full_name}) n'a pas le rôle élève.");
            }
        }
    }

    protected function normalizeAttendanceStatus(string $raw): string
    {
        return match (strtolower(trim($raw))) {
            'presence', 'present' => 'present',
            'absence', 'absent'   => 'absent',
            'retard', 'late'      => 'retard',
            'absence_justifiee'   => 'absence_justifiee',
            default               => 'not_marked',
        };
    }

    protected function formatTime(string $time): string
    {
        $t = trim($time);
        if (strlen($t) === 5) {
            return $t . ':00';
        }
        return $t !== '' ? $t : '08:00:00';
    }

    /**
     * Recalculate overall attendance stats counters in a single GROUP BY + upsert.
     *
     * @param  array<int, int> $studentIds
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
