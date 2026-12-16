<?php

namespace App\Http\Controllers\Api\Parent;

use App\Http\Controllers\Controller;
use App\Models\StudentRating;
use App\Models\User;
use Illuminate\Http\Request;

class ChildRatingsController extends Controller
{
    public function __invoke(Request $request, User $child)
    {
        abort_unless($request->user()->isParentOf($child), 403, 'Enfant non autorisé.');

        $q = StudentRating::query()
            ->where('student_id', $child->id);

        if ($request->filled('term')) {
            $q->where('term', $request->string('term'));
        }
        if ($request->filled('period')) {
            $q->where('period', $request->string('period'));
        }

        $rows = $q->selectRaw("
                term,
                period,
                ROUND(AVG(CASE WHEN rater_role='teacher' THEN stars END), 2) as avg_teacher_stars,
                ROUND(AVG(CASE WHEN rater_role='admin' THEN stars END), 2) as avg_admin_stars,
                ROUND(AVG(stars), 2) as avg_all_stars,
                SUM(CASE WHEN rater_role='teacher' THEN 1 ELSE 0 END) as teacher_count,
                SUM(CASE WHEN rater_role='admin' THEN 1 ELSE 0 END) as admin_count
            ")
            ->groupBy('term', 'period')
            ->orderByDesc('period')
            ->paginate(20);

        $detailsQuery = StudentRating::query()
            ->where('student_id', $child->id)
            ->with(['rater:id,firstname,lastname,subject_id', 'rater.subject:id,name'])
            ->orderByDesc('rated_at')
            ->orderByDesc('id');

        if ($request->filled('term')) {
            $detailsQuery->where('term', $request->string('term'));
        }
        if ($request->filled('period')) {
            $detailsQuery->where('period', $request->string('period'));
        }

        $details = $detailsQuery->limit(100)->get()->map(fn (StudentRating $r) => [
            'id'           => $r->id,
            'term'         => $r->term,
            'period'       => $r->period,
            'rated_at'     => optional($r->rated_at)->toDateString(),
            'stars'        => (int) $r->stars,
            'comment'      => $r->comment,
            'rater_role'   => $r->rater_role,
            'rater_name'   => $r->rater ? trim("{$r->rater->firstname} {$r->rater->lastname}") : ($r->rater_role === 'admin' ? 'Direction' : 'Enseignant'),
            'subject_name' => $r->rater?->subject?->name,
        ])->values();

        $payload = $rows->toArray();
        $payload['details'] = $details;

        return response()->json($payload);
    }
}
