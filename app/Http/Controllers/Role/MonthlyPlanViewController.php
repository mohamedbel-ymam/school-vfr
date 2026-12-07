<?php

namespace App\Http\Controllers\Role;

use App\Http\Controllers\Controller;
use App\Models\MonthlySubjectPlan;
use Carbon\Carbon;
use Illuminate\Http\Request;

class MonthlyPlanViewController extends Controller
{
    private function resolveMonthRange(Request $r): array
    {
        $r->validate([
            'month' => ['nullable', 'date_format:Y-m'],
        ]);

        $month = $r->query('month') ?: now()->format('Y-m');
        $start = Carbon::createFromFormat('Y-m', $month)->startOfMonth();

        return [$start->toDateString(), $start->copy()->endOfMonth()->toDateString()];
    }

    public function student(Request $r)
    {
        [$start, $end] = $this->resolveMonthRange($r);
        $user = $r->user();
        $degreeId = $user->degree_id;

        if (!$degreeId) {
            return response()->json([]);
        }

        return MonthlySubjectPlan::with(['subject:id,name', 'enseignant:id,firstname,lastname'])
            ->where('degree_id', $degreeId)
            ->whereBetween('plan_date', [$start, $end])
            ->orderBy('plan_date')
            ->get();
    }

    public function teacher(Request $r)
    {
        [$start, $end] = $this->resolveMonthRange($r);
        $user = $r->user();

        return MonthlySubjectPlan::with(['subject:id,name', 'degree:id,name'])
            ->where('teacher_id', $user->id)
            ->whereBetween('plan_date', [$start, $end])
            ->orderBy('plan_date')
            ->get();
    }

    public function parent(Request $r)
    {
        [$start, $end] = $this->resolveMonthRange($r);
        $childId = $r->query('child_id');
        $parent = $r->user();

        if ($childId !== null && $childId !== '') {
            $child = $parent->children()->whereKey((int) $childId)->first();
            if (!$child) {
                return response()->json(['message' => 'Enfant non autorisé.'], 403);
            }
        } else {
            $child = $parent->children()->first();
        }

        if (!$child || !$child->degree_id) {
            return response()->json([]);
        }

        return MonthlySubjectPlan::with(['subject:id,name', 'enseignant:id,firstname,lastname'])
            ->where('degree_id', $child->degree_id)
            ->whereBetween('plan_date', [$start, $end])
            ->orderBy('plan_date')
            ->get();
    }
}
