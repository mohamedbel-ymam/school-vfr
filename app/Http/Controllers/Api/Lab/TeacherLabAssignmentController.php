<?php

namespace App\Http\Controllers\Api\Lab;

use App\Http\Controllers\Controller;
use App\Http\Requests\Lab\GradeLabSubmissionRequest;
use App\Http\Requests\Lab\StoreLabAssignmentRequest;
use App\Http\Requests\Lab\UpdateLabAssignmentRequest;
use App\Http\Resources\Lab\LabAssignmentResource;
use App\Http\Resources\Lab\LabSubmissionResource;
use App\Models\LabAssignment;
use App\Models\LabSubmission;
use App\Services\Elab\ElabSubjectScopeService;
use Illuminate\Http\Request;

class TeacherLabAssignmentController extends Controller
{
    public function __construct(
        protected ElabSubjectScopeService $scopeService
    ) {}

    /**
     * List lab assignments owned by the authenticated teacher (admins see all).
     */
    public function index(Request $request)
    {
        $this->authorize('viewAny', LabAssignment::class);

        $user = $request->user();

        $query = LabAssignment::query()
            ->with([
                'experiment:id,subject,title,slug,difficulty_level,simulation_type,default_parameters,instructions,is_active,requires_assignment,target_level,course_chapter',
                'schoolClass:id,name,slug',
                'teacher:id,firstname,lastname',
            ])
            ->withCount('submissions')
            ->latest('id');

        if (!$user->isAdminOrSuperAdmin()) {
            $query->where('teacher_id', $user->id);
            $query->whereHas('experiment', fn ($q) => $this->scopeService->applyExperimentScope($q, $user));
        }

        if ($request->filled('class_id')) {
            $query->where('class_id', $request->integer('class_id'));
        }
        if ($request->filled('subject')) {
            $subject = strtolower(trim((string) $request->query('subject')));
            $query->whereHas('experiment', fn ($q) => $q->where('subject', $subject));
        }

        $perPage = max(1, min((int) $request->integer('per_page', 20), 100));

        return LabAssignmentResource::collection($query->paginate($perPage));
    }

    /**
     * Assign an E-Lab experiment to one of the teacher's defined classes.
     */
    public function store(StoreLabAssignmentRequest $request)
    {
        $this->authorize('create', LabAssignment::class);

        $data = $request->validated();
        $data['teacher_id'] = $request->user()->id;
        $data['max_score'] = $data['max_score'] ?? 20.00;

        $assignment = LabAssignment::create($data)->load([
            'experiment',
            'schoolClass:id,name,slug',
            'teacher:id,firstname,lastname',
        ]);

        return (new LabAssignmentResource($assignment))
            ->response()
            ->setStatusCode(201);
    }

    /**
     * Show a single assignment owned by the teacher.
     */
    public function show(LabAssignment $assignment)
    {
        $this->authorize('view', $assignment);

        $assignment->load([
            'experiment',
            'schoolClass:id,name,slug',
            'teacher:id,firstname,lastname',
        ])->loadCount('submissions');

        return new LabAssignmentResource($assignment);
    }

    /**
     * Update an assignment owned by the teacher.
     */
    public function update(UpdateLabAssignmentRequest $request, LabAssignment $assignment)
    {
        $this->authorize('update', $assignment);

        $assignment->update($request->validated());

        return new LabAssignmentResource(
            $assignment->fresh()->load(['experiment', 'schoolClass:id,name,slug', 'teacher:id,firstname,lastname'])
        );
    }

    /**
     * Delete an assignment owned by the teacher.
     */
    public function destroy(LabAssignment $assignment)
    {
        $this->authorize('delete', $assignment);

        $assignment->delete();

        return response()->json(['message' => 'Assignation E-Lab supprimée.']);
    }

    /**
     * View all student submissions (simulation data, conclusions, status) for a teacher-owned assignment.
     */
    public function submissions(Request $request, LabAssignment $assignment)
    {
        $this->authorize('viewSubmissions', $assignment);

        $query = LabSubmission::query()
            ->where('assignment_id', $assignment->id)
            ->with([
                'student:id,firstname,lastname,degree_id,avatar_status,avatar_url',
                'student.degree:id,name,slug',
            ])
            ->orderByDesc('submitted_at')
            ->orderByDesc('updated_at');

        if ($request->filled('status') && in_array($request->query('status'), LabSubmission::STATUSES, true)) {
            $query->where('status', $request->query('status'));
        }

        $perPage = max(1, min((int) $request->integer('per_page', 50), 100));

        return LabSubmissionResource::collection($query->paginate($perPage));
    }

    /**
     * View a specific student submission.
     */
    public function showSubmission(LabSubmission $submission)
    {
        $submission->load(['assignment.experiment', 'student:id,firstname,lastname,degree_id,avatar_status,avatar_url', 'student.degree:id,name,slug']);
        $this->authorize('view', $submission);

        return new LabSubmissionResource($submission);
    }

    /**
     * Grade a student lab submission and provide teacher feedback.
     */
    public function gradeSubmission(GradeLabSubmissionRequest $request, LabSubmission $submission)
    {
        $submission->loadMissing('assignment');
        $this->authorize('grade', $submission);

        $data = $request->validated();

        $submission->forceFill([
            'score'            => (float) $data['score'],
            'teacher_feedback' => isset($data['teacher_feedback']) ? trim(strip_tags($data['teacher_feedback'])) : null,
            'status'           => LabSubmission::STATUS_GRADED,
        ])->save();

        return response()->json([
            'message' => 'Travail E-Lab noté avec succès.',
            'data'    => new LabSubmissionResource(
                $submission->fresh()->load(['student:id,firstname,lastname,degree_id', 'assignment'])
            ),
        ]);
    }
}
