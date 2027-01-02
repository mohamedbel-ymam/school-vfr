<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Grade;
use App\Models\User;
use App\Support\AppliesTermDateFilter;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;

class GradeController extends Controller
{
    use AppliesTermDateFilter;

    public function index(Request $request)
    {
        $this->authorize('viewAny', Grade::class);

        $q = Grade::query()
            ->with([
                'subject:id,name',
                'student:id,firstname,lastname,email,degree_id',
                'student.degree:id,name,slug',
                'teacher:id,firstname,lastname',
            ])
            ->latest();

        if ($request->filled('student_id')) {
            $q->where('student_id', $request->integer('student_id'));
        }
        if ($request->filled('subject_id')) {
            $q->where('subject_id', $request->integer('subject_id'));
        }
        if ($request->filled('term')) {
            $term = (string) $request->string('term');
            $q->where('term', $term);
            $this->applyTermDateFilter($q, $term);
        }

        // Teachers (non-admin) only see grades they own/entered
        $user = $request->user();
        if (!$user->isAdminOrSuperAdmin()) {
            $q->where(function ($sub) use ($user) {
                $sub->where('teacher_id', $user->id)
                    ->orWhere('entered_by', $user->id);
            });
        }

        $perPage = max(1, min((int) $request->integer('per_page', 20), 100));

        $page = $q->paginate($perPage);
        $page->setCollection(
            $page->getCollection()->map(fn ($g) => (new \App\Http\Resources\GradeResource($g))->resolve())
        );

        return response()->json($page);
    }

    public function store(Request $request)
    {
        $this->authorize('create', Grade::class);

        $data = $request->validate([
            'student_id' => ['required', 'integer', 'exists:users,id'],
            'subject_id' => ['required', 'integer', 'exists:subjects,id'],
            'teacher_id' => ['nullable', 'integer', 'exists:users,id'],
            'term'       => ['required', 'string', 'max:10'],
            'exam_type'  => ['required', 'string', 'max:20'],
            'title'      => ['nullable', 'string', 'max:80'],
            'score'      => ['required', 'numeric', 'min:0'],
            'max_score'  => ['required', 'numeric', 'min:1'],
            'graded_at'  => ['nullable', 'date'],
            'comment'    => ['nullable', 'string', 'max:2000'],
        ]);

        if ((float) $data['score'] > (float) $data['max_score']) {
            return response()->json([
                'message' => 'La note ne peut pas dépasser le barème maximal.',
                'errors'  => ['score' => ['score must be <= max_score']],
            ], 422);
        }

        $student = User::findOrFail((int) $data['student_id']);
        if (!$student->isStudent()) {
            return response()->json([
                'message' => 'L\'utilisateur sélectionné n\'est pas un élève.',
                'errors'  => ['student_id' => ['Invalid student']],
            ], 422);
        }

        $user = $request->user();
        if (!$user->isAdminOrSuperAdmin()) {
            // Prevent teacher impersonation
            $data['teacher_id'] = $user->id;

            // Enforce subject scope
            if (!$user->canTeachSubject((int) $data['subject_id'])) {
                return response()->json(['message' => 'Vous n\'êtes pas autorisé à noter cette matière.'], 403);
            }

            // Enforce class/degree scope strictly (fail-closed if student has no degree)
            if ($student->degree_id === null || !$user->canAccessDegree((int) $student->degree_id)) {
                return response()->json(['message' => 'Cet élève n\'appartient pas à vos classes assignées.'], 403);
            }
        }

        $data['entered_by'] = $user->id;

        try {
            $grade = Grade::create($data);
        } catch (UniqueConstraintViolationException $e) {
            return response()->json([
                'message' => 'Une note pour cet élève, matière, session et évaluation existe déjà.',
                'errors'  => ['exam' => ['Une note pour cette évaluation existe déjà.']],
            ], 422);
        }

        return response()->json(
            (new \App\Http\Resources\GradeResource(
                $grade->load([
                    'subject:id,name',
                    'student:id,firstname,lastname,email,degree_id',
                    'student.degree:id,name,slug',
                    'teacher:id,firstname,lastname',
                ])
            ))->resolve(),
            201
        );
    }

    public function show(Grade $grade)
    {
        $this->authorize('view', $grade);

        return response()->json(
            (new \App\Http\Resources\GradeResource(
                $grade->load([
                    'subject:id,name',
                    'student:id,firstname,lastname,email,degree_id',
                    'student.degree:id,name,slug',
                    'teacher:id,firstname,lastname',
                ])
            ))->resolve()
        );
    }

    public function update(Request $request, Grade $grade)
    {
        $this->authorize('update', $grade);

        $data = $request->validate([
            'teacher_id' => ['nullable', 'integer', 'exists:users,id'],
            'term'       => ['sometimes', 'string', 'max:10'],
            'exam_type'  => ['sometimes', 'string', 'max:20'],
            'title'      => ['nullable', 'string', 'max:80'],
            'score'      => ['sometimes', 'numeric', 'min:0'],
            'max_score'  => ['sometimes', 'numeric', 'min:1'],
            'graded_at'  => ['nullable', 'date'],
            'comment'    => ['nullable', 'string', 'max:2000'],
        ]);

        // Prevent non-admin teachers from reassigning teacher_id
        if (!$request->user()->isAdminOrSuperAdmin()) {
            unset($data['teacher_id']);
        }

        $finalScore    = array_key_exists('score', $data) ? (float) $data['score'] : (float) $grade->score;
        $finalMaxScore = array_key_exists('max_score', $data) ? (float) $data['max_score'] : (float) $grade->max_score;

        if ($finalScore > $finalMaxScore) {
            return response()->json([
                'message' => 'score cannot exceed max_score',
                'errors'  => ['score' => ['score must be <= max_score']],
            ], 422);
        }

        try {
            $grade->update($data);
        } catch (UniqueConstraintViolationException $e) {
            return response()->json([
                'message' => 'Une note pour cet élève, matière, session et évaluation existe déjà.',
                'errors'  => ['exam' => ['Une note pour cette évaluation existe déjà.']],
            ], 422);
        }

        return response()->json(
            (new \App\Http\Resources\GradeResource(
                $grade->fresh()->load([
                    'subject:id,name',
                    'student:id,firstname,lastname,email,degree_id',
                    'student.degree:id,name,slug',
                    'teacher:id,firstname,lastname',
                ])
            ))->resolve()
        );
    }

    public function destroy(Grade $grade)
    {
        $this->authorize('delete', $grade);

        $grade->delete();

        return response()->json(['deleted' => true]);
    }
}
