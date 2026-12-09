<?php

namespace App\Http\Controllers\Api\Info;

use App\Http\Controllers\Controller;
use App\Http\Requests\Info\StoreInfoExerciseRequest;
use App\Http\Requests\Info\StoreInfoLessonRequest;
use App\Http\Requests\Info\UpdateInfoLessonRequest;
use App\Models\Degree;
use App\Models\InfoExercise;
use App\Models\InfoLesson;
use App\Services\InformatiqueAccess;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class InfoLessonController extends Controller
{
    /**
     * List lessons scoped to the authenticated user's Informatique role.
     */
    public function index(Request $request)
    {
        $this->authorize('viewAny', InfoLesson::class);

        $user = $request->user();
        $role = InformatiqueAccess::roleFor($user);

        $query = InfoLesson::query()
            ->with([
                'teacher:id,firstname,lastname',
                'schoolClass:id,name,slug',
                'exercises' => function ($q) use ($role, $user) {
                    $q->withCount('submissions');
                    if ($role === 'student') {
                        $q->with(['submissions' => fn ($sq) => $sq->where('student_id', $user->id)]);
                    }
                },
            ])
            ->orderBy('order_index')
            ->orderBy('id');

        if ($role === 'student') {
            $query->published()->where(function ($q) use ($user) {
                $q->whereNull('class_id')
                  ->orWhere('class_id', $user->degree_id);
            });
        } elseif ($role === 'teacher' && $request->boolean('mine_only')) {
            $query->where('teacher_id', $user->id);
        }

        if ($request->filled('language')) {
            $lang = strtolower(trim((string) $request->query('language')));
            if (in_array($lang, InfoLesson::LANGUAGES, true)) {
                $query->forLanguage($lang);
            }
        }

        if ($search = trim((string) $request->query('search', ''))) {
            $like = '%' . addcslashes($search, '%_\\') . '%';
            $query->where(function ($sub) use ($like) {
                $sub->where('title', 'like', $like)
                    ->orWhere('documentation_md', 'like', $like);
            });
        }

        return response()->json([
            'role' => $role,
            'data' => $query->get(),
        ]);
    }

    /**
     * Show a single lesson with its exercises & student's own submissions (if student).
     */
    public function show(Request $request, InfoLesson $lesson)
    {
        $this->authorize('view', $lesson);

        $user = $request->user();
        $role = InformatiqueAccess::roleFor($user);

        $lesson->load([
            'teacher:id,firstname,lastname',
            'schoolClass:id,name,slug',
            'exercises' => function ($q) use ($role, $user) {
                $q->withCount('submissions');
                if ($role === 'student') {
                    $q->with(['submissions' => fn ($sq) => $sq->where('student_id', $user->id)]);
                }
            },
        ]);

        return response()->json([
            'role' => $role,
            'data' => $lesson,
        ]);
    }

    /**
     * List Informatique classes available for the teacher's lesson targeting.
     */
    public function classes(Request $request)
    {
        $user = $request->user();
        $role = InformatiqueAccess::roleFor($user);

        if ($role === 'admin_readonly') {
            $ids = InformatiqueAccess::enrolledClassIds();
        } elseif ($role === 'teacher') {
            $ids = InformatiqueAccess::teacherClassIds($user);
            if (empty($ids)) {
                $ids = InformatiqueAccess::enrolledClassIds();
            }
        } else {
            abort(403);
        }

        $classes = Degree::whereIn('id', $ids)->orderBy('name')->get(['id', 'name', 'slug']);

        return response()->json(['data' => $classes]);
    }

    /**
     * Informatique teacher: create a new lesson.
     */
    public function store(StoreInfoLessonRequest $request)
    {
        $this->authorize('create', InfoLesson::class);

        $data = $request->validated();
        $baseSlug = $data['slug'] ?? Str::slug($data['title']);
        $slug = $baseSlug ?: ('cours-' . Str::random(6));
        $suffix = 1;
        while (InfoLesson::where('slug', $slug)->exists()) {
            $slug = $baseSlug . '-' . (++$suffix);
        }

        $lesson = InfoLesson::create([
            'teacher_id'       => $request->user()->id,
            'class_id'         => $data['class_id'] ?? null,
            'language'         => $data['language'],
            'title'            => trim($data['title']),
            'slug'             => $slug,
            'documentation_md' => $data['documentation_md'],
            'tutorial_steps'   => $data['tutorial_steps'],
            'order_index'      => $data['order_index'] ?? 0,
            'is_published'     => $data['is_published'] ?? true,
        ])->load(['teacher:id,firstname,lastname', 'schoolClass:id,name,slug', 'exercises']);

        return response()->json([
            'message' => 'Cours Informatique créé avec succès.',
            'data'    => $lesson,
        ], 201);
    }

    /**
     * Informatique teacher: update own lesson.
     */
    public function update(UpdateInfoLessonRequest $request, InfoLesson $lesson)
    {
        $this->authorize('update', $lesson);

        $lesson->update($request->validated());

        return response()->json([
            'message' => 'Cours mis à jour.',
            'data'    => $lesson->fresh()->load(['teacher:id,firstname,lastname', 'schoolClass:id,name,slug', 'exercises']),
        ]);
    }

    /**
     * Informatique teacher: delete own lesson.
     */
    public function destroy(InfoLesson $lesson)
    {
        $this->authorize('delete', $lesson);

        $lesson->delete();

        return response()->json(['message' => 'Cours supprimé.']);
    }

    /**
     * Informatique teacher: add an exercise to own lesson.
     */
    public function storeExercise(StoreInfoExerciseRequest $request, InfoLesson $lesson)
    {
        $this->authorize('update', $lesson);

        $data = $request->validated();
        $exercise = $lesson->exercises()->create([
            'title'                    => trim($data['title']),
            'instructions_md'          => $data['instructions_md'],
            'starter_code'             => $data['starter_code'],
            'expected_output_or_tests' => $data['expected_output_or_tests'],
            'points'                   => $data['points'] ?? 20,
            'due_date'                 => $data['due_date'] ?? null,
        ]);

        return response()->json([
            'message' => 'Exercice ajouté au cours.',
            'data'    => $exercise,
        ], 201);
    }

    /**
     * Informatique teacher: update an exercise on own lesson.
     */
    public function updateExercise(StoreInfoExerciseRequest $request, InfoExercise $exercise)
    {
        $this->authorize('update', $exercise);

        $exercise->update($request->validated());

        return response()->json([
            'message' => 'Exercice mis à jour.',
            'data'    => $exercise->fresh(),
        ]);
    }

    /**
     * Informatique teacher: delete an exercise on own lesson.
     */
    public function destroyExercise(InfoExercise $exercise)
    {
        $this->authorize('delete', $exercise);

        $exercise->delete();

        return response()->json(['message' => 'Exercice supprimé.']);
    }
}
