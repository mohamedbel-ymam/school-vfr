<?php

namespace App\Http\Controllers\Api\Dashboard;

use App\Http\Controllers\Controller;
use App\Models\AttendanceSession;
use App\Models\Degree;
use App\Models\Document;
use App\Models\Grade;
use App\Models\Homework;
use App\Models\LabExperiment;
use App\Models\Test;
use App\Models\Timetable;
use App\Models\User;
use App\Services\Elab\ElabSubjectScopeService;
use Illuminate\Http\Request;

class TeacherDashboardSummaryController extends Controller
{
    public function __invoke(Request $request, ElabSubjectScopeService $elabScope)
    {
        $user = $request->user();
        abort_unless($user && $user->hasAnyRoleSafe(['teacher', 'admin', 'superadmin']), 403, 'Accès réservé aux enseignants.');

        $user->loadMissing('subject:id,name,code');

        $currentMonday = now()->startOfWeek()->toDateString();

        // 1. Assigned degrees strictly scoped to this teacher
        $assignedIds = $user->isAdminOrSuperAdmin()
            ? Degree::query()->pluck('id')->all()
            : $user->assignedDegreeIds();

        $assignedDegrees = Degree::query()
            ->whereIn('id', $assignedIds)
            ->select(['id', 'name', 'slug'])
            ->orderBy('position')
            ->orderBy('name')
            ->get();

        $studentsByDegree = !empty($assignedIds)
            ? User::query()
                ->where('role', 'student')
                ->whereIn('degree_id', $assignedIds)
                ->selectRaw('degree_id, COUNT(*) as cnt')
                ->groupBy('degree_id')
                ->pluck('cnt', 'degree_id')
            : collect();

        $slotsByDegree = Timetable::query()
            ->where('teacher_id', $user->id)
            ->where(fn ($q) => $q->whereNull('week_start')->orWhereDate('week_start', $currentMonday))
            ->selectRaw('degree_id, COUNT(*) as cnt')
            ->groupBy('degree_id')
            ->pluck('cnt', 'degree_id');

        $classes = $assignedDegrees->map(fn ($deg) => [
            'id'             => $deg->id,
            'name'           => $deg->name,
            'slug'           => $deg->slug,
            'students_count' => (int) ($studentsByDegree[$deg->id] ?? 0),
            'weekly_slots'   => (int) ($slotsByDegree[$deg->id] ?? 0),
        ])->values();

        // 2. Today's class schedule (ISO day 1=Mon..7=Sun) strictly for current week or recurring slots
        $todayIso = (int) now()->dayOfWeekIso;
        $todayDate = now()->toDateString();

        $todaySessions = Timetable::query()
            ->where('teacher_id', $user->id)
            ->where('day_of_week', $todayIso)
            ->where(fn ($q) => $q->whereNull('week_start')->orWhereDate('week_start', $currentMonday))
            ->with(['degree:id,name,slug', 'subject:id,name', 'room:id,name', 'group:id,name'])
            ->orderByRaw('CASE WHEN start_time IS NULL THEN 1 ELSE 0 END')
            ->orderBy('start_time')
            ->get();

        $markedTodayDegreeIds = AttendanceSession::query()
            ->where('session_date', $todayDate)
            ->whereIn('degree_id', $assignedIds)
            ->whereHas('records')
            ->pluck('degree_id')
            ->unique()
            ->all();

        $todaySchedule = $todaySessions->map(fn ($tt) => [
            'id'                => $tt->id,
            'degree_id'         => $tt->degree_id,
            'degree_name'       => $tt->degree?->name ?? 'Classe',
            'subject_name'      => $tt->subject?->name ?? ($user->subject?->name ?? 'Cours'),
            'room_name'         => $tt->room?->name,
            'group_name'        => $tt->group?->name,
            'start_time'        => $tt->start ?? ($tt->start_time ? substr($tt->start_time, 0, 5) : null),
            'end_time'          => $tt->end ?? ($tt->end_time ? substr($tt->end_time, 0, 5) : null),
            'attendance_marked' => in_array($tt->degree_id, $markedTodayDegreeIds, true),
        ])->values();

        $weeklySlotsCount = Timetable::query()
            ->where('teacher_id', $user->id)
            ->where(fn ($q) => $q->whereNull('week_start')->orWhereDate('week_start', $currentMonday))
            ->count();

        // 3. Grade distribution (on /20 scale) strictly for grades owned/entered by this teacher
        $teacherGrades = Grade::query()
            ->where(fn ($q) => $q->where('teacher_id', $user->id)->orWhere('entered_by', $user->id))
            ->where('max_score', '>', 0)
            ->join('users as u', 'u.id', '=', 'grades.student_id')
            ->leftJoin('degrees as d', 'd.id', '=', 'u.degree_id')
            ->get(['grades.score', 'grades.max_score', 'u.degree_id', 'd.name as degree_name']);

        $buckets = [
            ['band' => '< 10',  'count' => 0, 'color' => '#ef4444'],
            ['band' => '10–12', 'count' => 0, 'color' => '#f59e0b'],
            ['band' => '12–14', 'count' => 0, 'color' => '#3b82f6'],
            ['band' => '14–16', 'count' => 0, 'color' => '#10b981'],
            ['band' => '16–20', 'count' => 0, 'color' => '#6366f1'],
        ];

        $classGradeSums = [];
        $totalScore20 = 0.0;

        foreach ($teacherGrades as $g) {
            $on20 = ((float) $g->score / (float) $g->max_score) * 20.0;
            $totalScore20 += $on20;

            if ($on20 < 10) {
                $buckets[0]['count']++;
            } elseif ($on20 < 12) {
                $buckets[1]['count']++;
            } elseif ($on20 < 14) {
                $buckets[2]['count']++;
            } elseif ($on20 < 16) {
                $buckets[3]['count']++;
            } else {
                $buckets[4]['count']++;
            }

            if ($g->degree_id) {
                $key = (int) $g->degree_id;
                if (!isset($classGradeSums[$key])) {
                    $classGradeSums[$key] = ['degree_id' => $key, 'degree_name' => $g->degree_name ?? 'Classe', 'sum' => 0.0, 'count' => 0];
                }
                $classGradeSums[$key]['sum'] += $on20;
                $classGradeSums[$key]['count']++;
            }
        }

        $gradesCount = $teacherGrades->count();
        $avgOn20 = $gradesCount > 0 ? round($totalScore20 / $gradesCount, 2) : null;

        $classAverages = collect($classGradeSums)->map(fn ($row) => [
            'degree_id'   => $row['degree_id'],
            'degree_name' => $row['degree_name'],
            'avg_on_20'   => round($row['sum'] / max(1, $row['count']), 2),
            'count'       => $row['count'],
        ])->values();

        // 4. Teacher's own homeworks, documents & tests
        $upcomingHomeworks = Homework::query()
            ->where('teacher_id', $user->id)
            ->where(fn ($q) => $q->whereNull('due_at')->orWhere('due_at', '>=', now()))
            ->with('degree:id,name')
            ->orderBy('due_at')
            ->limit(5)
            ->get(['id', 'title', 'degree_id', 'due_at', 'file_path', 'created_at']);

        $recentDocuments = Document::query()
            ->where('teacher_id', $user->id)
            ->with('degree:id,name')
            ->latest('id')
            ->limit(5)
            ->get(['id', 'title', 'degree_id', 'file_path', 'created_at']);

        $docsCount  = Document::query()->where('teacher_id', $user->id)->count();
        $hwsCount   = Homework::query()->where('teacher_id', $user->id)->count();
        $testsCount = Test::query()->where('teacher_id', $user->id)->count();

        // 5. E-Lab activities strictly scoped to this teacher's authorized disciplines
        $elabMeta = $elabScope->metadataFor($user);
        $hasElabAccess = (bool) ($elabMeta['has_full_access'] || !empty($elabMeta['allowed_subjects']));

        $elabActivities = collect();
        if ($hasElabAccess) {
            $labsQuery = LabExperiment::query()->where('is_active', true);
            $elabScope->applyExperimentScope($labsQuery, $user);

            $elabActivities = $labsQuery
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
                ])
                ->values();
        }

        return response()->json([
            'data' => [
                'kpis' => [
                    'assigned_classes' => $classes->count(),
                    'total_students'   => $classes->sum('students_count'),
                    'today_sessions'   => $todaySchedule->count(),
                    'weekly_slots'     => $weeklySlotsCount,
                    'documents_count'  => $docsCount,
                    'homeworks_count'  => $hwsCount,
                    'tests_count'      => $testsCount,
                    'grades_count'     => $gradesCount,
                    'avg_on_20'        => $avgOn20,
                ],
                'classes'            => $classes,
                'today_schedule'     => $todaySchedule,
                'today_date'         => $todayDate,
                'grade_distribution' => $buckets,
                'class_averages'     => $classAverages,
                'upcoming_homeworks' => $upcomingHomeworks,
                'recent_documents'   => $recentDocuments,
                'has_elab_access'    => $hasElabAccess,
                'elab_activities'    => $elabActivities,
            ],
        ]);
    }
}
