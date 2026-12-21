<?php

namespace App\Http\Controllers\Api\Dashboard;

use App\Http\Controllers\Controller;
use App\Models\AppSetting;
use App\Models\AttendanceRecord;
use App\Models\Document;
use App\Models\Grade;
use App\Models\Homework;
use App\Models\LabExperiment;
use App\Models\LabSubmission;
use App\Models\StudentRating;
use App\Models\TestAssignment;
use App\Models\TestAttempt;
use App\Models\Timetable;
use App\Services\InformatiqueAccess;
use Illuminate\Http\Request;

class StudentDashboardSummaryController extends Controller
{
    public function __invoke(Request $request)
    {
        $student = $request->user();
        abort_unless($student && $student->isStudent(), 403, 'Accès réservé aux élèves.');

        $student->loadMissing(['degree:id,name,slug', 'groups:id,name,slug']);

        $currentMonday = now()->startOfWeek()->toDateString();
        $degreeId      = $student->degree_id;
        $groupIds      = collect([$student->group_id])
            ->merge($student->groups->pluck('id'))
            ->filter()
            ->map(fn ($id) => (int) $id)
            ->unique()
            ->values()
            ->all();

        // 1. Real grades & trend (strictly student's own grades)
        $grades = Grade::query()
            ->where('student_id', $student->id)
            ->where('max_score', '>', 0)
            ->with('subject:id,name')
            ->orderByRaw('COALESCE(graded_at, created_at) ASC')
            ->get();

        $gradeTrend = $grades->take(-12)->values()->map(function ($g) {
            $pct  = round(((float) $g->score / (float) $g->max_score) * 100, 1);
            $on20 = round(((float) $g->score / (float) $g->max_score) * 20, 2);
            return [
                'id'          => $g->id,
                'label'       => $g->title ?: ($g->subject?->name ?? 'Éval'),
                'subject'     => $g->subject?->name ?? 'Matière',
                'date'        => optional($g->graded_at ?? $g->created_at)->format('d/m'),
                'score'       => (float) $g->score,
                'max_score'   => (float) $g->max_score,
                'score_on_20' => $on20,
                'percent'     => $pct,
            ];
        });

        $subjectAverages = $grades->groupBy(fn ($g) => $g->subject?->name ?? 'Autre')
            ->map(function ($group, $subjectName) {
                $avg20 = $group->avg(fn ($g) => ((float) $g->score / (float) $g->max_score) * 20);
                return [
                    'subject'   => $subjectName,
                    'avg_on_20' => round((float) $avg20, 2),
                    'count'     => $group->count(),
                ];
            })
            ->sortByDesc('avg_on_20')
            ->values();

        $overallAvgOn20 = $grades->isNotEmpty()
            ? round((float) $grades->avg(fn ($g) => ((float) $g->score / (float) $g->max_score) * 20), 2)
            : null;

        // 2. Real attendance (last 30 days) — NULL when no sessions marked (never fake 100%)
        $since30d = now()->subDays(30)->toDateString();
        $attRow = AttendanceRecord::query()
            ->join('attendance_sessions as s', 's.id', '=', 'attendance_records.attendance_session_id')
            ->where('attendance_records.student_id', $student->id)
            ->where('s.session_date', '>=', $since30d)
            ->selectRaw("
                COUNT(*) as total,
                SUM(CASE WHEN attendance_records.status IN ('presence', 'present', 'retard') THEN 1 ELSE 0 END) as presences,
                SUM(CASE WHEN attendance_records.status IN ('absence', 'absent') THEN 1 ELSE 0 END) as absences,
                SUM(CASE WHEN attendance_records.status = 'absence_justifiee' THEN 1 ELSE 0 END) as justified
            ")
            ->first();

        $attTotal    = (int) ($attRow->total ?? 0);
        $attPresent  = (int) ($attRow->presences ?? 0);
        $attAbsences = (int) ($attRow->absences ?? 0);
        $attJust     = (int) ($attRow->justified ?? 0);
        $attRate     = $attTotal > 0 ? round(($attPresent / $attTotal) * 100, 1) : null;

        // 3. Real teacher evaluations / stars (student_ratings)
        $ratings = StudentRating::query()
            ->where('student_id', $student->id)
            ->with(['rater:id,firstname,lastname,subject_id', 'rater.subject:id,name'])
            ->orderByDesc('rated_at')
            ->orderByDesc('id')
            ->limit(6)
            ->get();

        $avgStars = StudentRating::query()
            ->where('student_id', $student->id)
            ->avg('stars');

        $recentRatings = $ratings->map(fn ($r) => [
            'id'           => $r->id,
            'stars'        => (int) $r->stars,
            'comment'      => $r->comment,
            'author'       => trim(($r->rater?->firstname ?? '') . ' ' . ($r->rater?->lastname ?? '')) ?: 'Enseignant',
            'subject_name' => $r->rater_role === 'admin' ? 'Direction' : ($r->rater?->subject?->name ?? 'Évaluation'),
            'date'         => optional($r->rated_at ?? $r->created_at)->toDateString(),
        ])->values();

        // 4. Real E-Lab & Informatique Academy access/progress (zero invented XP!)
        $elabEnabled = AppSetting::isElabStudentAccessEnabled();
        $canAccessInformatique = InformatiqueAccess::canAccess($student);

        $totalActiveLabs = $elabEnabled
            ? LabExperiment::query()->where('is_active', true)->count()
            : 0;

        $completedLabIds = $elabEnabled
            ? LabSubmission::query()
                ->join('lab_assignments as la', 'la.id', '=', 'lab_submissions.assignment_id')
                ->where('lab_submissions.student_id', $student->id)
                ->whereIn('lab_submissions.status', ['submitted', 'graded'])
                ->distinct()
                ->pluck('la.experiment_id')
            : collect();

        $completedLabsCount = $completedLabIds->count();
        $totalLabSubmissions = $elabEnabled
            ? LabSubmission::query()->where('student_id', $student->id)->count()
            : 0;

        $completedTestsCount = TestAttempt::query()
            ->where('student_id', $student->id)
            ->whereNotNull('completed_at')
            ->where('is_valid', true)
            ->count();

        // 5. Real upcoming assignments, recent documents & active tests
        $upcomingHomeworks = $degreeId
            ? Homework::query()
                ->where('degree_id', $degreeId)
                ->where(fn ($q) => $q->whereNull('due_at')->orWhere('due_at', '>=', now()->subDay()))
                ->orderByRaw('CASE WHEN due_at IS NULL THEN 1 ELSE 0 END')
                ->orderBy('due_at')
                ->limit(6)
                ->get(['id', 'title', 'subject_name', 'teacher_name', 'due_at', 'file_path'])
            : collect();

        $recentDocuments = $degreeId
            ? Document::query()
                ->where('degree_id', $degreeId)
                ->latest('id')
                ->limit(5)
                ->get(['id', 'title', 'subject_name', 'teacher_name', 'file_path', 'created_at'])
            : collect();

        $assignedTests = TestAssignment::query()
            ->where('student_id', $student->id)
            ->whereHas('test', fn ($q) => $q->where('is_active', true))
            ->with('test:id,title,global_time_minutes,total_questions,grade_value')
            ->limit(5)
            ->get()
            ->map(fn ($a) => [
                'id'                  => $a->test->id,
                'title'               => $a->test->title,
                'global_time_minutes' => $a->test->global_time_minutes,
                'total_questions'     => $a->test->total_questions,
                'grade_value'         => $a->test->grade_value,
            ])
            ->values();

        // 6. Real weekly timetable (current week + recurring slots only, private group isolation)
        $timetableSlots = collect();
        if ($degreeId) {
            $ttQuery = Timetable::query()
                ->where('degree_id', $degreeId)
                ->where(fn ($q) => $q->whereNull('week_start')->orWhereDate('week_start', $currentMonday))
                ->with(['subject:id,name', 'teacher:id,firstname,lastname', 'room:id,name']);

            if (!empty($groupIds)) {
                $ttQuery->where(fn ($q) => $q->whereNull('group_id')->orWhereIn('group_id', $groupIds));
            } else {
                $ttQuery->whereNull('group_id');
            }

            $timetableSlots = $ttQuery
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
        }

        // 7. Recommended E-Lab experiments (strictly active LabExperiments & only when student E-Lab is open)
        $recommendedLabs = $elabEnabled
            ? LabExperiment::query()
                ->where('is_active', true)
                ->orderBy('subject')
                ->orderBy('title')
                ->limit(6)
                ->get(['id', 'slug', 'title', 'subject', 'difficulty_level'])
                ->map(fn ($exp) => [
                    'id'         => $exp->id,
                    'slug'       => $exp->slug,
                    'title'      => $exp->title,
                    'subject'    => $exp->subject,
                    'difficulty' => $exp->difficulty_level,
                    'completed'  => $completedLabIds->contains($exp->id),
                ])
                ->values()
            : collect();

        return response()->json([
            'data' => [
                'student' => [
                    'id'                      => $student->id,
                    'full_name'               => $student->full_name,
                    'degree'                  => $student->degree ? [
                        'id'   => $student->degree->id,
                        'name' => $student->degree->name,
                        'slug' => $student->degree->slug,
                    ] : null,
                    'avatar_public_url'       => $student->avatar_public_url,
                    'can_access_informatique' => $canAccessInformatique,
                    'academy_xp_points'       => $canAccessInformatique ? (int) ($student->academy_xp_points ?? 0) : null,
                ],
                'features' => [
                    'elab_enabled'            => $elabEnabled,
                    'can_access_informatique' => $canAccessInformatique,
                ],
                'elab_progress' => [
                    'completed_labs'  => $completedLabsCount,
                    'total_labs'      => $totalActiveLabs,
                    'lab_submissions' => $totalLabSubmissions,
                ],
                'kpis' => [
                    'avg_on_20'               => $overallAvgOn20,
                    'grades_count'            => $grades->count(),
                    'attendance_rate'         => $attRate,
                    'attendance_marked_count' => $attTotal,
                    'presences_30d'           => $attPresent,
                    'absences_30d'            => $attAbsences,
                    'justified_30d'           => $attJust,
                    'avg_stars'               => $avgStars !== null ? round((float) $avgStars, 1) : null,
                    'upcoming_hw'             => $upcomingHomeworks->count(),
                    'documents_count'         => $recentDocuments->count(),
                    'active_tests'            => $assignedTests->count(),
                    'completed_tests'         => $completedTestsCount,
                    'weekly_lessons_count'    => $timetableSlots->count(),
                ],
                'grade_trend'        => $gradeTrend,
                'subject_averages'   => $subjectAverages,
                'recent_ratings'     => $recentRatings,
                'upcoming_homeworks' => $upcomingHomeworks,
                'recent_documents'   => $recentDocuments,
                'assigned_tests'     => $assignedTests,
                'timetable'          => $timetableSlots,
                'recommended_labs'   => $recommendedLabs,
            ],
        ]);
    }
}
