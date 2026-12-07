<?php

namespace App\Http\Controllers\Teacher;

use App\Http\Controllers\Controller;
use App\Models\Test;
use App\Models\TestAttempt;
use Illuminate\Http\Request;

class TestController extends Controller
{
    public function show(Test $test)
    {
        $this->authorize('view', $test);

        $test->load('questions');
        // Owner teacher / admin is permitted to see correct_answer
        $test->questions->each->makeVisible('correct_answer');

        return response()->json([
            'id'                    => $test->id,
            'title'                 => $test->title,
            'description'           => $test->description,
            'degree_id'             => $test->degree_id,
            'global_time_minutes'   => $test->global_time_minutes,
            'question_time_minutes' => $test->question_time_minutes,
            'total_questions'       => $test->total_questions,
            'grade_value'           => $test->grade_value,
            'is_active'             => $test->is_active,
            'questions'             => $test->questions,
        ]);
    }

    public function index(Request $request)
    {
        $this->authorize('viewAny', Test::class);

        $user = $request->user();
        $query = Test::query()->latest();

        if (!$user->isAdminOrSuperAdmin()) {
            $query->where('teacher_id', $user->id);
        }

        return response()->json($query->get());
    }

    /** Create a new test */
    public function store(Request $request)
    {
        $this->authorize('create', Test::class);

        $data = $request->validate([
            'title'                 => ['required', 'string', 'max:255'],
            'description'           => ['nullable', 'string', 'max:5000'],
            'global_time_minutes'   => ['required', 'numeric', 'min:1', 'max:600'],
            'question_time_minutes' => ['nullable', 'numeric', 'min:1', 'max:120'],
            'total_questions'       => ['required', 'integer', 'min:1', 'max:200'],
            'grade_value'           => ['required', 'numeric', 'min:1', 'max:100'],
        ]);

        $data['teacher_id'] = $request->user()->id;

        $test = Test::create($data);

        return response()->json($test, 201);
    }

    /** Update test */
    public function update(Request $request, Test $test)
    {
        $this->authorize('update', $test);

        $data = $request->validate([
            'title'                 => ['sometimes', 'required', 'string', 'max:255'],
            'description'           => ['nullable', 'string', 'max:5000'],
            'global_time_minutes'   => ['sometimes', 'numeric', 'min:1', 'max:600'],
            'question_time_minutes' => ['nullable', 'numeric', 'min:1', 'max:120'],
            'total_questions'       => ['sometimes', 'integer', 'min:1', 'max:200'],
            'grade_value'           => ['sometimes', 'numeric', 'min:1', 'max:100'],
        ]);

        $test->update($data);

        return response()->json($test);
    }

    /** Activate test — allow students to enter */
    public function activate(Test $test)
    {
        $this->authorize('update', $test);

        $test->update(['is_active' => true]);

        return response()->json(['message' => 'Test activated']);
    }

    /** Results */
    public function results(Test $test)
    {
        $this->authorize('view', $test);

        $results = TestAttempt::with(['student:id,firstname,lastname,degree_id,avatar_status,avatar_url', 'student.degree:id,name,slug'])
            ->where('test_id', $test->id)
            ->orderByDesc('attempt_number')
            ->get();

        return response()->json($results);
    }

    public function destroy(Test $test)
    {
        $this->authorize('delete', $test);

        $test->questions()->delete();
        $test->assignments()->delete();
        $test->attempts()->delete();
        $test->delete();

        return response()->json(['message' => 'Test supprimé avec succès']);
    }
}
