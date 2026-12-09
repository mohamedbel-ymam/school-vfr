<?php

namespace App\Http\Controllers\Api\Info;

use App\Http\Controllers\Controller;
use App\Http\Requests\Info\GradeInfoSubmissionRequest;
use App\Http\Requests\Info\SubmitInfoCodeRequest;
use App\Models\InfoExercise;
use App\Models\InfoSubmission;
use App\Services\InformatiqueAccess;
use Illuminate\Http\Request;

class InfoSubmissionController extends Controller
{
    /**
     * Student: submit (or resubmit if not yet graded) code for an exercise.
     * Note: Zero server-side execution — code is only validated as UTF-8 text and stored as JSON.
     */
    public function submit(SubmitInfoCodeRequest $request, InfoExercise $exercise)
    {
        $exercise->load('lesson');
        $this->authorize('submit', [InfoSubmission::class, $exercise]);

        $student = $request->user();

        $submission = InfoSubmission::firstOrNew([
            'exercise_id' => $exercise->id,
            'student_id'  => $student->id,
        ]);

        if ($submission->exists && $submission->score !== null) {
            return response()->json([
                'message' => 'Cet exercice a déjà été noté par votre enseignant.',
            ], 409);
        }

        $data = $request->validated();
        $cleanCode = array_intersect_key($data['submitted_code'], array_flip(['python', 'html', 'css']));

        $submission->submitted_code = $cleanCode;
        $submission->passed_tests = (bool) ($data['passed_tests'] ?? false);
        $submission->submitted_at = now();
        $submission->save();

        return response()->json([
            'message' => 'Votre code a été soumis au professeur !',
            'data'    => $submission->fresh(),
        ]);
    }

    /**
     * Informatique teacher (or admin read-only): list all student submissions for an exercise.
     */
    public function indexForExercise(Request $request, InfoExercise $exercise)
    {
        $exercise->load(['lesson.teacher:id,firstname,lastname', 'lesson.schoolClass:id,name']);
        $user = $request->user();
        $role = InformatiqueAccess::roleFor($user);

        if ($role === 'teacher' && (int) $exercise->lesson->teacher_id !== (int) $user->id) {
            abort(403, "Vous ne pouvez consulter que les soumissions de vos propres cours.");
        }

        if (!in_array($role, ['teacher', 'admin_readonly'], true)) {
            abort(403);
        }

        $submissions = InfoSubmission::query()
            ->where('exercise_id', $exercise->id)
            ->with(['student:id,firstname,lastname,email,degree_id', 'student.degree:id,name'])
            ->latest('submitted_at')
            ->get();

        return response()->json([
            'exercise' => $exercise,
            'role'     => $role,
            'data'     => $submissions,
        ]);
    }

    /**
     * Informatique teacher ONLY: grade a student submission with score and feedback.
     */
    public function grade(GradeInfoSubmissionRequest $request, InfoSubmission $submission)
    {
        $submission->load('exercise.lesson');
        $this->authorize('grade', $submission);

        $data = $request->validated();
        $submission->score = (float) $data['score'];
        $submission->teacher_feedback = isset($data['teacher_feedback'])
            ? trim(strip_tags((string) $data['teacher_feedback']))
            : null;
        $submission->save();

        return response()->json([
            'message' => 'Note et appréciation enregistrées.',
            'data'    => $submission->fresh()->load(['student:id,firstname,lastname,email,degree_id', 'student.degree:id,name']),
        ]);
    }
}
