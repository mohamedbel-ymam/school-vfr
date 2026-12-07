<?php

namespace App\Http\Controllers\Api\Lab;

use App\Http\Controllers\Controller;
use App\Models\LabAssignment;
use App\Models\User;
use Illuminate\Http\Request;

class ParentLabController extends Controller
{
    /**
     * Read-only view of a linked child's assigned E-Lab experiments, completion status, and grades.
     */
    public function childLabs(Request $request, User $child)
    {
        $parent = $request->user();
        abort_unless($parent && $parent->isParentOf($child), 403, 'Accès interdit : cet élève n\'est pas rattaché à votre compte.');

        $child->loadMissing('degree:id,name,slug');

        if (!$child->degree_id) {
            return response()->json([
                'child' => [
                    'id'          => $child->id,
                    'full_name'   => $child->full_name,
                    'degree_name' => null,
                ],
                'summary' => [
                    'total'     => 0,
                    'submitted' => 0,
                    'graded'    => 0,
                    'avg_pct'   => null,
                ],
                'data' => [],
            ]);
        }

        $assignments = LabAssignment::query()
            ->where('class_id', $child->degree_id)
            ->with([
                'experiment:id,subject,title,slug,difficulty_level,simulation_type',
                'teacher:id,firstname,lastname',
                'submissions' => fn ($q) => $q->where('student_id', $child->id),
            ])
            ->orderByRaw('CASE WHEN due_date IS NULL THEN 1 ELSE 0 END')
            ->orderBy('due_date')
            ->orderByDesc('id')
            ->get();

        $gradedScores = [];
        $submittedCount = 0;
        $gradedCount = 0;

        $items = $assignments->map(function (LabAssignment $a) use (&$gradedScores, &$submittedCount, &$gradedCount) {
            $sub = $a->submissions->first();
            $status = $sub?->status ?? 'not_started';

            if (in_array($status, ['submitted', 'graded'], true)) {
                $submittedCount++;
            }
            if ($status === 'graded' && $sub?->score !== null && (float) $a->max_score > 0) {
                $gradedCount++;
                $gradedScores[] = ((float) $sub->score / (float) $a->max_score) * 100.0;
            }

            return [
                'assignment_id'    => $a->id,
                'title'            => $a->title,
                'subject'          => $a->experiment?->subject,
                'experiment_title' => $a->experiment?->title,
                'difficulty_level' => $a->experiment?->difficulty_level,
                'teacher_name'     => trim(($a->teacher?->firstname ?? '') . ' ' . ($a->teacher?->lastname ?? '')),
                'due_date'         => optional($a->due_date)->toIso8601String(),
                'max_score'        => (float) $a->max_score,
                'status'           => $status,
                'score'            => $sub?->score !== null ? (float) $sub->score : null,
                'teacher_feedback' => $sub?->teacher_feedback,
                'submitted_at'     => optional($sub?->submitted_at)->toIso8601String(),
            ];
        })->values();

        return response()->json([
            'child' => [
                'id'          => $child->id,
                'full_name'   => $child->full_name,
                'degree_name' => $child->degree?->name,
            ],
            'summary' => [
                'total'     => $items->count(),
                'submitted' => $submittedCount,
                'graded'    => $gradedCount,
                'avg_pct'   => !empty($gradedScores) ? round(array_sum($gradedScores) / count($gradedScores), 1) : null,
            ],
            'data' => $items,
        ]);
    }
}
