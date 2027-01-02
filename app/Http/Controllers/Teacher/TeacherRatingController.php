<?php

namespace App\Http\Controllers\Teacher;

use App\Http\Controllers\Controller;
use App\Models\StudentRating;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\Request;

class TeacherRatingController extends Controller
{
    public function index(Request $request)
    {
        $q = StudentRating::query()
            ->where('rater_role', 'teacher')
            ->where('rater_id', $request->user()->id)
            ->with([
                'student:id,firstname,lastname,degree_id',
                'student.degree:id,name,slug',
            ])
            ->orderByDesc('rated_at')
            ->orderByDesc('id');

        if ($request->filled('student_id')) {
            $q->where('student_id', $request->integer('student_id'));
        }
        if ($request->filled('term')) {
            $q->where('term', $request->string('term'));
        }
        if ($request->filled('period')) {
            $q->where('period', $request->string('period'));
        }

        $perPage = max(1, min((int) $request->integer('per_page', 20), 100));

        return response()->json($q->paginate($perPage));
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'student_id' => ['required', 'integer', 'exists:users,id'],
            'term'       => ['required', 'string', 'max:10'],
            'stars'      => ['required', 'integer', 'min:1', 'max:5'],
            'rated_at'   => ['nullable', 'date'],
            'comment'    => ['nullable', 'string', 'max:2000'],
        ]);

        $student = User::findOrFail((int) $data['student_id']);
        if (!$student->isStudent()) {
            return response()->json(['message' => 'L\'utilisateur sélectionné n\'est pas un élève.'], 422);
        }

        $user = $request->user();
        if (!$user->isAdminOrSuperAdmin() && ($student->degree_id === null || !$user->canAccessDegree((int) $student->degree_id))) {
            return response()->json(['message' => 'Cet élève n\'appartient pas à vos classes assignées.'], 403);
        }

        $period = $request->filled('rated_at')
            ? Carbon::parse($data['rated_at'])->format('Y-m')
            : now()->format('Y-m');

        $rating = StudentRating::updateOrCreate(
            [
                'student_id' => $data['student_id'],
                'rater_id'   => $user->id,
                'rater_role' => 'teacher',
                'term'       => $data['term'],
                'period'     => $period,
            ],
            [
                'stars'    => $data['stars'],
                'rated_at' => $data['rated_at'] ?? now()->toDateString(),
                'comment'  => $data['comment'] ?? null,
            ]
        );

        return response()->json($rating->fresh()->load([
            'student:id,firstname,lastname,degree_id',
            'student.degree:id,name,slug',
            'rater:id,firstname,lastname',
        ]), 200);
    }

    public function update(Request $request, StudentRating $rating)
    {
        $this->authorize('update', $rating);

        $data = $request->validate([
            'stars'    => ['sometimes', 'integer', 'min:1', 'max:5'],
            'rated_at' => ['nullable', 'date'],
            'comment'  => ['nullable', 'string', 'max:2000'],
        ]);

        $rating->update($data);

        return response()->json($rating->fresh()->load([
            'student:id,firstname,lastname,degree_id',
            'student.degree:id,name,slug',
            'rater:id,firstname,lastname',
        ]));
    }
}
