<?php

namespace App\Http\Controllers\Teacher;

use App\Http\Controllers\Controller;
use App\Models\Test;
use App\Models\TestAssignment;
use App\Models\TestAttempt;
use App\Models\User;
use Illuminate\Http\Request;

class TestAssignmentController extends Controller
{
    /** Assign students (ownership + student role + teacher degree scope checked, batch upsert) */
    public function assignStudents(Request $request, Test $test)
    {
        $this->authorize('update', $test);

        $validated = $request->validate([
            'student_ids'   => ['required', 'array', 'min:1', 'max:500'],
            'student_ids.*' => ['required', 'integer', 'exists:users,id'],
        ]);

        $user = $request->user();
        $students = User::query()
            ->whereIn('id', $validated['student_ids'])
            ->get(['id', 'role', 'degree_id']);

        $validIds = [];
        foreach ($students as $student) {
            if (!$student->isStudent()) {
                continue;
            }
            if (!$user->isAdminOrSuperAdmin() && ($student->degree_id === null || !$user->canAccessDegree((int) $student->degree_id))) {
                return response()->json(['message' => 'Un ou plusieurs élèves n\'appartiennent pas à vos classes assignées.'], 403);
            }
            $validIds[] = $student->id;
        }

        if (empty($validIds)) {
            return response()->json(['message' => 'Aucun élève valide sélectionné.'], 422);
        }

        $now = now();
        $rows = array_map(fn ($sid) => [
            'test_id'    => $test->id,
            'student_id' => $sid,
            'created_at' => $now,
            'updated_at' => $now,
        ], array_values(array_unique($validIds)));

        TestAssignment::upsert($rows, ['test_id', 'student_id'], ['updated_at']);

        return response()->json(['message' => 'Students assigned', 'count' => count($rows)]);
    }

    /** Invalidate attempt */
    public function invalidateAttempt(TestAttempt $attempt)
    {
        $test = $attempt->test;
        abort_unless($test !== null, 404);
        $this->authorize('update', $test);

        $attempt->update(['is_valid' => false]);

        return response()->json(['message' => 'Attempt invalidated']);
    }

    /** Allow retry for a student */
    public function allowRetry(TestAssignment $assignment)
    {
        $test = $assignment->test;
        abort_unless($test !== null, 404);
        $this->authorize('update', $test);

        $assignment->update(['can_retry' => true]);

        return response()->json(['message' => 'Retry allowed']);
    }
}
