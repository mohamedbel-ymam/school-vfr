<?php

namespace App\Http\Controllers\Api\Lab;

use App\Http\Controllers\Controller;
use App\Http\Requests\Lab\SaveLabSubmissionRequest;
use App\Http\Resources\Lab\LabAssignmentResource;
use App\Http\Resources\Lab\LabExperimentResource;
use App\Http\Resources\Lab\LabSubmissionResource;
use App\Models\LabAssignment;
use App\Models\LabExperiment;
use App\Models\LabSubmission;
use App\Services\Elab\ElabSubjectScopeService;
use Illuminate\Http\Request;

class StudentLabController extends Controller
{
    public function __construct(
        protected ElabSubjectScopeService $scopeService
    ) {}

    /**
     * Sandbox / Free Explore: browse all OPEN (`requires_assignment = false`) active experiments.
     * Course-dedicated experiments (`requires_assignment = true`) stay hidden from Free Explore
     * and appear in "Mes TP assignés" ONLY once the concerned teacher assigns them to the student's level.
     */
    public function sandboxIndex(Request $request)
    {
        $this->authorize('viewAny', LabExperiment::class);

        $user = $request->user();

        $query = LabExperiment::query()
            ->active()
            ->orderBy('subject')
            ->orderBy('title');

        // Keep legacy/open experiments always open in Sandbox; hide course-dedicated ones from Free Explore for students
        $this->scopeService->applyExperimentScope($query, $user, 'subject', sandboxOnlyForStudents: true);

        if ($request->filled('subject')) {
            $subject = strtolower(trim((string) $request->query('subject')));
            if (in_array($subject, LabExperiment::SUBJECTS, true)) {
                $query->forSubject($subject);
            }
        }

        if ($request->filled('difficulty_level')) {
            $diff = strtolower(trim((string) $request->query('difficulty_level')));
            if (in_array($diff, LabExperiment::DIFFICULTIES, true)) {
                $query->where('difficulty_level', $diff);
            }
        }

        if ($search = trim((string) $request->query('search', ''))) {
            $like = '%' . addcslashes($search, '%_\\') . '%';
            $query->where(function ($sub) use ($like) {
                $sub->where('title', 'like', $like)
                    ->orWhere('description', 'like', $like)
                    ->orWhere('simulation_type', 'like', $like);
            });
        }

        $perPage = max(1, min((int) $request->integer('per_page', 50), 100));

        return LabExperimentResource::collection($query->paginate($perPage));
    }

    /**
     * Sandbox / Free Explore: open any active experiment without requiring an assignment.
     */
    public function sandboxShow(LabExperiment $experiment)
    {
        $this->authorize('view', $experiment);

        return response()->json([
            'mode' => 'sandbox',
            'data' => new LabExperimentResource($experiment),
        ]);
    }

    /**
     * List E-Lab assignments assigned strictly to the authenticated student's class,
     * eager-loading the student's own submission.
     */
    public function assignments(Request $request)
    {
        $student = $request->user();
        abort_unless($student && $student->isStudent(), 403);

        if (!$student->degree_id) {
            return response()->json(['data' => []]);
        }

        $query = LabAssignment::query()
            ->where('class_id', $student->degree_id)
            ->whereHas('experiment', fn ($q) => $q->active())
            ->with([
                'experiment',
                'schoolClass:id,name,slug',
                'teacher:id,firstname,lastname',
                'submissions' => fn ($q) => $q->where('student_id', $student->id),
            ])
            ->orderByRaw('CASE WHEN due_date IS NULL THEN 1 ELSE 0 END')
            ->orderBy('due_date')
            ->orderByDesc('id');

        if ($request->filled('subject')) {
            $subject = strtolower(trim((string) $request->query('subject')));
            if (in_array($subject, LabExperiment::SUBJECTS, true)) {
                $query->whereHas('experiment', fn ($q) => $q->where('subject', $subject));
            }
        }

        $perPage = max(1, min((int) $request->integer('per_page', 20), 100));

        return LabAssignmentResource::collection($query->paginate($perPage));
    }

    /**
     * Open a single assigned lab (includes merged effective_parameters + student's own submission).
     */
    public function showAssignment(Request $request, LabAssignment $assignment)
    {
        $this->authorize('view', $assignment);

        $student = $request->user();
        $assignment->load([
            'experiment',
            'schoolClass:id,name,slug',
            'teacher:id,firstname,lastname',
            'submissions' => fn ($q) => $q->where('student_id', $student->id),
        ]);

        return new LabAssignmentResource($assignment);
    }

    /**
     * Save in-progress simulation data & draft conclusion for an assigned lab.
     */
    public function saveProgress(SaveLabSubmissionRequest $request, LabAssignment $assignment)
    {
        $student = $request->user();

        $submission = LabSubmission::firstOrNew([
            'assignment_id' => $assignment->id,
            'student_id'    => $student->id,
        ]);

        if ($submission->exists && $submission->status === LabSubmission::STATUS_GRADED) {
            return response()->json([
                'message' => 'Ce travail a déjà été noté et ne peut plus être modifié.',
            ], 409);
        }

        $data = $request->validated();

        $submission->recorded_data = $data['recorded_data'] ?? ($submission->recorded_data ?? []);
        if (array_key_exists('student_conclusion', $data)) {
            $submission->student_conclusion = $data['student_conclusion'] !== null
                ? trim(strip_tags($data['student_conclusion']))
                : null;
        }
        $submission->status = LabSubmission::STATUS_IN_PROGRESS;
        $submission->save();

        return response()->json([
            'message' => 'Progression enregistrée.',
            'data'    => new LabSubmissionResource($submission->fresh()),
        ]);
    }

    /**
     * Submit final recorded simulation data and conclusion for teacher grading.
     */
    public function submit(SaveLabSubmissionRequest $request, LabAssignment $assignment)
    {
        $student = $request->user();

        $submission = LabSubmission::firstOrNew([
            'assignment_id' => $assignment->id,
            'student_id'    => $student->id,
        ]);

        if ($submission->exists && $submission->status === LabSubmission::STATUS_GRADED) {
            return response()->json([
                'message' => 'Ce travail a déjà été noté et ne peut plus être resoumis.',
            ], 409);
        }

        $data = $request->validated();

        $recordedData = $data['recorded_data'] ?? $submission->recorded_data;
        if (empty($recordedData)) {
            return response()->json([
                'message' => 'Veuillez enregistrer des mesures de simulation avant de soumettre.',
                'errors'  => ['recorded_data' => ['Des données expérimentales sont requises pour la soumission.']],
            ], 422);
        }

        $submission->recorded_data = $recordedData;
        if (array_key_exists('student_conclusion', $data)) {
            $submission->student_conclusion = $data['student_conclusion'] !== null
                ? trim(strip_tags($data['student_conclusion']))
                : null;
        }
        $submission->status = LabSubmission::STATUS_SUBMITTED;
        $submission->submitted_at = now();
        $submission->save();

        return response()->json([
            'message' => 'Compte-rendu E-Lab soumis avec succès.',
            'data'    => new LabSubmissionResource($submission->fresh()),
        ]);
    }
}
