<?php

namespace App\Http\Controllers\Api\Dashboard;

use App\Http\Controllers\Controller;
use App\Models\AttendanceRecord;
use App\Models\Degree;
use App\Models\Document;
use App\Models\Grade;
use App\Models\Group;
use App\Models\Homework;
use App\Models\LabExperiment;
use App\Models\Test;
use App\Models\Timetable;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\Request;

class AdminDashboardSummaryController extends Controller
{
    public function __invoke(Request $request)
    {
        $user = $request->user();
        abort_unless($user && $user->isAdminOrSuperAdmin(), 403, 'Accès réservé aux administrateurs.');

        $since30d      = now()->subDays(30)->toDateString();
        $since14d      = now()->subDays(13)->startOfDay();
        $currentMonday = now()->startOfWeek()->toDateString();

        // 1. Real user counts by role
        $roleCounts = User::query()
            ->selectRaw('LOWER(COALESCE(role, "")) as role_key, COUNT(*) as total')
            ->groupBy('role_key')
            ->pluck('total', 'role_key');

        $pendingStudentsCount = User::query()
            ->where('role', 'student')
            ->where(function ($q) {
                $q->where('is_approved', false)
                    ->orWhere('approval_status', 'pending');
            })
            ->count();

        $studentsCount  = (int) ($roleCounts['student'] ?? 0);
        $teachersCount  = (int) ($roleCounts['teacher'] ?? 0);
        $parentsCount   = (int) ($roleCounts['parent'] ?? 0);
        $boursiersCount = (int) ($roleCounts['boursier'] ?? 0);

        $degreesCount = Degree::query()->count();
        $groupsCount  = Group::query()->count();
        $docsCount    = Document::query()->count();
        $upcomingHw   = Homework::query()
            ->where(fn ($q) => $q->whereNull('due_at')->orWhere('due_at', '>=', now()))
            ->count();
        $activeTests  = Test::query()->where('is_active', true)->count();
        $labsCount    = LabExperiment::query()->where('is_active', true)->count();
        $weeklyTimetablesCount = Timetable::query()
            ->where(fn ($q) => $q->whereNull('week_start')->orWhereDate('week_start', $currentMonday))
            ->count();

        // 2. School-wide attendance rate (last 30 days) — NULL when no attendance recorded (never fake 100%)
        $attTotals = AttendanceRecord::query()
            ->join('attendance_sessions as s', 's.id', '=', 'attendance_records.attendance_session_id')
            ->where('s.session_date', '>=', $since30d)
            ->selectRaw("
                COUNT(*) as total_marked,
                SUM(CASE WHEN attendance_records.status IN ('presence', 'present', 'retard') THEN 1 ELSE 0 END) as present_cnt,
                SUM(CASE WHEN attendance_records.status IN ('absence', 'absent') THEN 1 ELSE 0 END) as absent_cnt,
                SUM(CASE WHEN attendance_records.status = 'absence_justifiee' THEN 1 ELSE 0 END) as justified_cnt
            ")
            ->first();

        $totalMarked = (int) ($attTotals->total_marked ?? 0);
        $presentCnt  = (int) ($attTotals->present_cnt ?? 0);
        $schoolAttendanceRate = $totalMarked > 0 ? round(($presentCnt / $totalMarked) * 100, 1) : null;

        // School-wide average grade (%)
        $avgGradeRaw = Grade::query()
            ->where('max_score', '>', 0)
            ->selectRaw('ROUND(AVG((score * 100.0) / max_score), 1) as avg_pct')
            ->value('avg_pct');

        // 3. Per-class (Degree) occupancy & performance analytics (N+1 free)
        $degrees = Degree::query()
            ->select(['id', 'name', 'slug'])
            ->orderBy('position')
            ->orderBy('name')
            ->get();

        $studentsByDegree = User::query()
            ->where('role', 'student')
            ->whereNotNull('degree_id')
            ->selectRaw('degree_id, COUNT(*) as cnt')
            ->groupBy('degree_id')
            ->pluck('cnt', 'degree_id');

        $groupsByDegree = Group::query()
            ->whereNotNull('degree_id')
            ->selectRaw('degree_id, COUNT(*) as cnt')
            ->groupBy('degree_id')
            ->pluck('cnt', 'degree_id');

        $gradesByDegree = Grade::query()
            ->join('users as u', 'u.id', '=', 'grades.student_id')
            ->whereNotNull('u.degree_id')
            ->where('grades.max_score', '>', 0)
            ->selectRaw('u.degree_id, ROUND(AVG((grades.score * 100.0) / grades.max_score), 1) as avg_pct, COUNT(grades.id) as grades_count')
            ->groupBy('u.degree_id')
            ->get()
            ->keyBy('degree_id');

        $attendanceByDegree = AttendanceRecord::query()
            ->join('attendance_sessions as s', 's.id', '=', 'attendance_records.attendance_session_id')
            ->where('s.session_date', '>=', $since30d)
            ->selectRaw("
                s.degree_id,
                COUNT(*) as total_cnt,
                SUM(CASE WHEN attendance_records.status IN ('presence', 'present', 'retard') THEN 1 ELSE 0 END) as present_cnt,
                SUM(CASE WHEN attendance_records.status IN ('absence', 'absent') THEN 1 ELSE 0 END) as absent_cnt
            ")
            ->groupBy('s.degree_id')
            ->get()
            ->keyBy('degree_id');

        $docsByDegree = Document::query()
            ->selectRaw('degree_id, COUNT(*) as cnt')
            ->groupBy('degree_id')
            ->pluck('cnt', 'degree_id');

        $hwByDegree = Homework::query()
            ->selectRaw('degree_id, COUNT(*) as cnt')
            ->groupBy('degree_id')
            ->pluck('cnt', 'degree_id');

        $classAnalytics = $degrees->map(function ($deg) use (
            $studentsByDegree,
            $groupsByDegree,
            $gradesByDegree,
            $attendanceByDegree,
            $docsByDegree,
            $hwByDegree
        ) {
            $gradeStat = $gradesByDegree->get($deg->id);
            $attStat   = $attendanceByDegree->get($deg->id);
            $attTotal  = (int) ($attStat->total_cnt ?? 0);
            $attPres   = (int) ($attStat->present_cnt ?? 0);

            return [
                'id'                      => $deg->id,
                'name'                    => $deg->name,
                'slug'                    => $deg->slug,
                'students_count'          => (int) ($studentsByDegree[$deg->id] ?? 0),
                'groups_count'            => (int) ($groupsByDegree[$deg->id] ?? 0),
                'avg_grade_percent'       => $gradeStat?->avg_pct !== null ? (float) $gradeStat->avg_pct : null,
                'grades_count'            => (int) ($gradeStat->grades_count ?? 0),
                'attendance_rate'         => $attTotal > 0 ? round(($attPres / $attTotal) * 100, 1) : null,
                'attendance_marked_count' => $attTotal,
                'absences_30d'            => (int) ($attStat->absent_cnt ?? 0),
                'documents_count'         => (int) ($docsByDegree[$deg->id] ?? 0),
                'homeworks_count'         => (int) ($hwByDegree[$deg->id] ?? 0),
            ];
        })->values();

        // 4. 14-day activity trend (documents, homeworks, grades)
        $days = collect(range(13, 0))->map(fn ($i) => now()->subDays($i)->toDateString());

        $docDays = Document::query()
            ->where('created_at', '>=', $since14d)
            ->selectRaw('DATE(created_at) as d, COUNT(*) as cnt')
            ->groupBy('d')
            ->pluck('cnt', 'd');

        $hwDays = Homework::query()
            ->where('created_at', '>=', $since14d)
            ->selectRaw('DATE(created_at) as d, COUNT(*) as cnt')
            ->groupBy('d')
            ->pluck('cnt', 'd');

        $gradeDays = Grade::query()
            ->where('created_at', '>=', $since14d)
            ->selectRaw('DATE(created_at) as d, COUNT(*) as cnt')
            ->groupBy('d')
            ->pluck('cnt', 'd');

        $activityTrend = $days->map(fn ($d) => [
            'date'      => $d,
            'label'     => Carbon::parse($d)->format('d/m'),
            'documents' => (int) ($docDays[$d] ?? 0),
            'homeworks' => (int) ($hwDays[$d] ?? 0),
            'grades'    => (int) ($gradeDays[$d] ?? 0),
        ])->values();

        $hasActivityTrend = $activityTrend->sum(fn ($r) => $r['documents'] + $r['homeworks'] + $r['grades']) > 0;

        // 5. Attendance risk watchlist (real unexcused/justified absences in last 30 days)
        $riskRows = AttendanceRecord::query()
            ->join('attendance_sessions as s', 's.id', '=', 'attendance_records.attendance_session_id')
            ->join('users as u', 'u.id', '=', 'attendance_records.student_id')
            ->leftJoin('degrees as deg', 'deg.id', '=', 'u.degree_id')
            ->where('s.session_date', '>=', $since30d)
            ->whereIn('attendance_records.status', ['absence', 'absent', 'absence_justifiee'])
            ->selectRaw("
                u.id as student_id,
                u.firstname,
                u.lastname,
                deg.name as degree_name,
                SUM(CASE WHEN attendance_records.status IN ('absence', 'absent') THEN 1 ELSE 0 END) as unexcused,
                SUM(CASE WHEN attendance_records.status = 'absence_justifiee' THEN 1 ELSE 0 END) as justified
            ")
            ->groupBy('u.id', 'u.firstname', 'u.lastname', 'deg.name')
            ->orderByDesc('unexcused')
            ->orderByDesc('justified')
            ->limit(6)
            ->get()
            ->map(fn ($r) => [
                'student_id'  => (int) $r->student_id,
                'full_name'   => trim("{$r->firstname} {$r->lastname}"),
                'degree_name' => $r->degree_name ?? '—',
                'unexcused'   => (int) $r->unexcused,
                'justified'   => (int) $r->justified,
                'risk'        => ((int) $r->unexcused >= 3) ? 'danger' : (((int) $r->unexcused >= 1) ? 'attention' : 'ok'),
            ])
            ->values();

        // 6. System activity log (real recent records)
        $activityLog = collect()
            ->merge(
                User::query()->latest('created_at')->limit(4)->get(['id', 'firstname', 'lastname', 'role', 'created_at'])
                    ->map(fn ($u) => [
                        'id'         => "user-{$u->id}",
                        'type'       => 'user',
                        'title'      => trim("{$u->firstname} {$u->lastname}"),
                        'subtitle'   => 'Nouveau compte (' . ($u->role ?: 'utilisateur') . ')',
                        'created_at' => optional($u->created_at)->toIso8601String(),
                    ])
            )
            ->merge(
                Document::query()->with('degree:id,name')->latest('created_at')->limit(4)->get(['id', 'title', 'teacher_name', 'degree_id', 'created_at'])
                    ->map(fn ($d) => [
                        'id'         => "doc-{$d->id}",
                        'type'       => 'document',
                        'title'      => $d->title,
                        'subtitle'   => ($d->teacher_name ?: 'Enseignant') . ' • ' . ($d->degree?->name ?? 'Classe'),
                        'created_at' => optional($d->created_at)->toIso8601String(),
                    ])
            )
            ->merge(
                Homework::query()->with('degree:id,name')->latest('created_at')->limit(4)->get(['id', 'title', 'teacher_name', 'degree_id', 'created_at'])
                    ->map(fn ($h) => [
                        'id'         => "hw-{$h->id}",
                        'type'       => 'homework',
                        'title'      => $h->title,
                        'subtitle'   => 'Devoir • ' . ($h->degree?->name ?? 'Classe'),
                        'created_at' => optional($h->created_at)->toIso8601String(),
                    ])
            )
            ->merge(
                Test::query()->with('teacher:id,firstname,lastname')->latest('created_at')->limit(3)->get(['id', 'title', 'teacher_id', 'is_active', 'created_at'])
                    ->map(fn ($t) => [
                        'id'         => "test-{$t->id}",
                        'type'       => 'test',
                        'title'      => $t->title,
                        'subtitle'   => ($t->is_active ? 'Examen actif' : 'Brouillon') . ' • ' . trim(($t->teacher?->firstname ?? '') . ' ' . ($t->teacher?->lastname ?? '')),
                        'created_at' => optional($t->created_at)->toIso8601String(),
                    ])
            )
            ->sortByDesc('created_at')
            ->take(10)
            ->values();

        return response()->json([
            'data' => [
                'kpis' => [
                    'students_count'          => $studentsCount,
                    'pending_students_count'  => $pendingStudentsCount,
                    'teachers_count'          => $teachersCount,
                    'parents_count'           => $parentsCount,
                    'boursiers_count'         => $boursiersCount,
                    'degrees_count'           => $degreesCount,
                    'groups_count'            => $groupsCount,
                    'weekly_timetables_count' => $weeklyTimetablesCount,
                    'documents_count'         => $docsCount,
                    'upcoming_hw'             => $upcomingHw,
                    'active_tests'            => $activeTests,
                    'labs_count'              => $labsCount,
                    'attendance_rate'         => $schoolAttendanceRate,
                    'attendance_marked_count' => $totalMarked,
                    'absences_30d'            => (int) ($attTotals->absent_cnt ?? 0),
                    'justified_30d'           => (int) ($attTotals->justified_cnt ?? 0),
                    'avg_grade_pct'           => $avgGradeRaw !== null ? (float) $avgGradeRaw : null,
                ],
                'class_analytics'      => $classAnalytics,
                'activity_trend'       => $activityTrend,
                'has_activity_trend'   => $hasActivityTrend,
                'attendance_watchlist' => $riskRows,
                'activity_log'         => $activityLog,
            ],
        ]);
    }
}
