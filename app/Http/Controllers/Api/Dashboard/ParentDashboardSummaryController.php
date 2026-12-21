<?php

namespace App\Http\Controllers\Api\Dashboard;

use App\Http\Controllers\Controller;
use App\Models\AttendanceRecord;
use App\Models\Document;
use App\Models\Grade;
use App\Models\Homework;
use App\Models\StudentRating;
use App\Models\Timetable;
use Illuminate\Http\Request;

class ParentDashboardSummaryController extends Controller
{
    public function __invoke(Request $request)
    {
        $parent = $request->user();
        abort_unless($parent && $parent->isParent(), 403, 'Accès réservé aux parents.');

        $currentMonday = now()->startOfWeek()->toDateString();

        $children = $parent->children()
            ->with(['degree:id,name,slug', 'groups:id,name,slug'])
            ->orderBy('firstname')
            ->get(['id', 'firstname', 'lastname', 'degree_id', 'group_id', 'student_parent_id', 'avatar_status', 'avatar_url']);

        // Strict ownership validation whenever child_id is supplied
        $requestedChildId = $request->query('child_id');
        if ($requestedChildId !== null && $requestedChildId !== '') {
            $selectedChild = $children->firstWhere('id', (int) $requestedChildId);
            if (!$selectedChild) {
                return response()->json(['message' => 'Accès interdit : cet élève n\'est pas rattaché à votre compte.'], 403);
            }
        } else {
            $selectedChild = $children->first();
        }

        $childrenPayload = $children->map(fn ($c) => [
            'id'                => $c->id,
            'firstname'         => $c->firstname,
            'lastname'          => $c->lastname,
            'full_name'         => $c->full_name,
            'degree_id'         => $c->degree_id,
            'degree_name'       => $c->degree?->name ?? 'Classe non assignée',
            'avatar_public_url' => $c->avatar_public_url,
        ])->values();

        if (!$selectedChild) {
            return response()->json([
                'data' => [
                    'children'         => [],
                    'selected_child'   => null,
                    'attendance'       => null,
                    'grades'           => ['avg_on_20' => null, 'count' => 0, 'trend' => [], 'by_subject' => []],
                    'avg_stars'        => null,
                    'feedback'         => [],
                    'timetable'        => [],
                    'homeworks'        => [],
                    'recent_documents' => [],
                ],
            ]);
        }

        $since30d = now()->subDays(30)->toDateString();

        // 1. Real attendance summary & alerts for the selected child ONLY
        $attRows = AttendanceRecord::query()
            ->join('attendance_sessions as s', 's.id', '=', 'attendance_records.attendance_session_id')
            ->leftJoin('subjects as sub', 'sub.id', '=', 's.subject_id')
            ->where('attendance_records.student_id', $selectedChild->id)
            ->where('s.session_date', '>=', $since30d)
            ->orderByDesc('s.session_date')
            ->get([
                'attendance_records.id',
                'attendance_records.status',
                's.session_date',
                's.start_time',
                'sub.name as subject_name',
            ]);

        $presences = 0;
        $absences  = 0;
        $justified = 0;
        $retards   = 0;
        $alerts    = [];

        foreach ($attRows as $r) {
            $st = strtolower((string) $r->status);
            if (in_array($st, ['presence', 'present'], true)) {
                $presences++;
            } elseif ($st === 'retard') {
                $retards++;
                $alerts[] = [
                    'id'           => $r->id,
                    'date'         => (string) $r->session_date,
                    'time'         => $r->start_time ? substr((string) $r->start_time, 0, 5) : null,
                    'status'       => 'retard',
                    'subject_name' => $r->subject_name ?? 'Séance',
                ];
            } elseif ($st === 'absence_justifiee') {
                $justified++;
                $alerts[] = [
                    'id'           => $r->id,
                    'date'         => (string) $r->session_date,
                    'time'         => $r->start_time ? substr((string) $r->start_time, 0, 5) : null,
                    'status'       => 'absence_justifiee',
                    'subject_name' => $r->subject_name ?? 'Séance',
                ];
            } elseif (in_array($st, ['absence', 'absent'], true)) {
                $absences++;
                $alerts[] = [
                    'id'           => $r->id,
                    'date'         => (string) $r->session_date,
                    'time'         => $r->start_time ? substr((string) $r->start_time, 0, 5) : null,
                    'status'       => 'absence',
                    'subject_name' => $r->subject_name ?? 'Séance',
                ];
            }
        }

        $totalMarked = $presences + $retards + $absences + $justified;
        // NULL rate & 'none' risk when no attendance session was marked (never fake 100%)
        $attendanceRate = $totalMarked > 0 ? round((($presences + $retards) / $totalMarked) * 100, 1) : null;
        $riskLevel = $totalMarked === 0
            ? 'none'
            : ($absences >= 3 ? 'danger' : (($absences >= 1 || $retards >= 2) ? 'attention' : 'ok'));

        // 2. Real grade progression & per-subject breakdown
        $grades = Grade::query()
            ->where('student_id', $selectedChild->id)
            ->where('max_score', '>', 0)
            ->with(['subject:id,name', 'teacher:id,firstname,lastname'])
            ->orderByRaw('COALESCE(graded_at, created_at) ASC')
            ->get();

        $gradeTrend = $grades->take(-12)->values()->map(fn ($g) => [
            'id'          => $g->id,
            'label'       => $g->title ?: ($g->subject?->name ?? 'Éval'),
            'subject'     => $g->subject?->name ?? 'Matière',
            'date'        => optional($g->graded_at ?? $g->created_at)->format('d/m'),
            'score'       => (float) $g->score,
            'max_score'   => (float) $g->max_score,
            'score_on_20' => round(((float) $g->score / (float) $g->max_score) * 20, 2),
            'percent'     => round(((float) $g->score / (float) $g->max_score) * 100, 1),
        ]);

        $bySubject = $grades->groupBy(fn ($g) => $g->subject?->name ?? 'Autre')
            ->map(fn ($grp, $name) => [
                'subject'   => $name,
                'avg_on_20' => round((float) $grp->avg(fn ($g) => ((float) $g->score / (float) $g->max_score) * 20), 2),
                'count'     => $grp->count(),
            ])
            ->sortByDesc('avg_on_20')
            ->values();

        $avgOn20 = $grades->isNotEmpty()
            ? round((float) $grades->avg(fn ($g) => ((float) $g->score / (float) $g->max_score) * 20), 2)
            : null;

        // 3. Real teacher & administration feedback
        $ratings = StudentRating::query()
            ->where('student_id', $selectedChild->id)
            ->with(['rater:id,firstname,lastname,subject_id', 'rater.subject:id,name'])
            ->orderByDesc('rated_at')
            ->orderByDesc('id')
            ->limit(15)
            ->get();

        $avgStars = $ratings->isNotEmpty() ? round((float) $ratings->avg('stars'), 1) : null;

        $feedback = collect()
            ->merge(
                $ratings->map(function ($r) {
                    $subjectLabel = $r->rater?->subject?->name;
                    $source = $r->rater_role === 'admin'
                        ? 'Direction'
                        : ($subjectLabel ? "Prof · {$subjectLabel}" : 'Enseignant');

                    return [
                        'id'           => "rating-{$r->id}",
                        'source'       => $source,
                        'author'       => trim(($r->rater?->firstname ?? '') . ' ' . ($r->rater?->lastname ?? '')) ?: 'Équipe pédagogique',
                        'subject_name' => $subjectLabel,
                        'stars'        => (int) $r->stars,
                        'term'         => $r->term,
                        'period'       => $r->period,
                        'comment'      => $r->comment ?: 'Évaluation comportementale enregistrée.',
                        'date'         => optional($r->rated_at ?? $r->created_at)->toDateString(),
                    ];
                })
            )
            ->merge(
                $grades->filter(fn ($g) => !empty(trim((string) $g->comment)))
                    ->take(-5)
                    ->map(fn ($g) => [
                        'id'      => "grade-{$g->id}",
                        'source'  => $g->subject?->name ?? 'Note',
                        'author'  => trim(($g->teacher?->firstname ?? '') . ' ' . ($g->teacher?->lastname ?? '')) ?: 'Enseignant',
                        'stars'   => null,
                        'term'    => $g->term,
                        'comment' => $g->comment,
                        'date'    => optional($g->graded_at ?? $g->created_at)->toDateString(),
                    ])
            )
            ->sortByDesc('date')
            ->take(10)
            ->values();

        // 4. Real current-week timetable (all child groups), upcoming homeworks & recent documents
        $timetable       = collect();
        $homeworks       = collect();
        $recentDocuments = collect();

        if ($selectedChild->degree_id) {
            $groupIds = collect([$selectedChild->group_id])
                ->merge($selectedChild->groups->pluck('id'))
                ->filter()
                ->map(fn ($id) => (int) $id)
                ->unique()
                ->values()
                ->all();

            $ttQ = Timetable::query()
                ->where('degree_id', $selectedChild->degree_id)
                ->where(fn ($q) => $q->whereNull('week_start')->orWhereDate('week_start', $currentMonday))
                ->with(['subject:id,name', 'teacher:id,firstname,lastname', 'room:id,name']);

            if (!empty($groupIds)) {
                $ttQ->where(fn ($q) => $q->whereNull('group_id')->orWhereIn('group_id', $groupIds));
            } else {
                $ttQ->whereNull('group_id');
            }

            $timetable = $ttQ
                ->orderBy('day_of_week')
                ->orderByRaw('CASE WHEN start_time IS NULL THEN 1 ELSE 0 END')
                ->orderBy('start_time')
                ->get()
                ->map(fn ($tt) => [
                    'id'           => $tt->id,
                    'day_of_week'  => (int) $tt->day_of_week,
                    'start_time'   => $tt->start ?? ($tt->start_time ? substr($tt->start_time, 0, 5) : null),
                    'end_time'     => $tt->end ?? ($tt->end_time ? substr($tt->end_time, 0, 5) : null),
                    'subject_name' => $tt->subject?->name ?? 'Cours',
                    'teacher_name' => trim(($tt->teacher?->firstname ?? '') . ' ' . ($tt->teacher?->lastname ?? '')),
                    'room_name'    => $tt->room?->name,
                ])
                ->values();

            $homeworks = Homework::query()
                ->where('degree_id', $selectedChild->degree_id)
                ->where(fn ($q) => $q->whereNull('due_at')->orWhere('due_at', '>=', now()->subDay()))
                ->orderByRaw('CASE WHEN due_at IS NULL THEN 1 ELSE 0 END')
                ->orderBy('due_at')
                ->limit(5)
                ->get(['id', 'title', 'subject_name', 'teacher_name', 'due_at']);

            $recentDocuments = Document::query()
                ->where('degree_id', $selectedChild->degree_id)
                ->latest('id')
                ->limit(5)
                ->get(['id', 'title', 'subject_name', 'teacher_name', 'created_at']);
        }

        return response()->json([
            'data' => [
                'children'       => $childrenPayload,
                'selected_child' => [
                    'id'                => $selectedChild->id,
                    'full_name'         => $selectedChild->full_name,
                    'degree_id'         => $selectedChild->degree_id,
                    'degree_name'       => $selectedChild->degree?->name ?? 'Classe non assignée',
                    'avatar_public_url' => $selectedChild->avatar_public_url,
                ],
                'attendance' => [
                    'rate'         => $attendanceRate,
                    'total_marked' => $totalMarked,
                    'presences'    => $presences,
                    'absences'     => $absences,
                    'justified'    => $justified,
                    'retards'      => $retards,
                    'risk_level'   => $riskLevel,
                    'alerts'       => array_slice($alerts, 0, 8),
                ],
                'grades' => [
                    'avg_on_20'  => $avgOn20,
                    'count'      => $grades->count(),
                    'trend'      => $gradeTrend,
                    'by_subject' => $bySubject,
                ],
                'avg_stars'        => $avgStars,
                'feedback'         => $feedback,
                'timetable'        => $timetable,
                'homeworks'        => $homeworks,
                'recent_documents' => $recentDocuments,
            ],
        ]);
    }
}
