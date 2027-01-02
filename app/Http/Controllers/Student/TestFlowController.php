<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Models\Test;
use App\Models\TestAssignment;
use App\Models\TestAttempt;
use App\Models\TestAttemptAnswer;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class TestFlowController extends Controller
{
    /** List tests assigned to student */
    public function myTests(Request $request)
    {
        $studentId = $request->user()->id;

        $tests = TestAssignment::where('student_id', $studentId)
            ->with('test')
            ->get()
            ->pluck('test')
            ->filter(fn ($test) => $test && $test->is_active)
            ->values();

        return response()->json($tests);
    }

    /** Start test -> create attempt */
    public function start(Request $request, Test $test)
    {
        $studentId = $request->user()->id;

        if (!$test->is_active) {
            return response()->json(['message' => 'Ce test n\'est pas encore actif.'], 403);
        }

        return DB::transaction(function () use ($test, $studentId) {
            $assignment = TestAssignment::where('test_id', $test->id)
                ->where('student_id', $studentId)
                ->lockForUpdate()
                ->first();

            if (!$assignment || $assignment->is_locked) {
                return response()->json(['error' => 'Not allowed', 'message' => 'Accès non autorisé à ce test.'], 403);
            }

            // If an unfinished active attempt already exists, resume it
            $openAttempt = TestAttempt::where('test_id', $test->id)
                ->where('student_id', $studentId)
                ->whereNull('completed_at')
                ->where('is_valid', true)
                ->latest('id')
                ->first();

            if ($openAttempt && !$this->isAttemptExpired($openAttempt, $test)) {
                return response()->json(['attempt_id' => $openAttempt->id]);
            }

            $attemptCount = TestAttempt::where('test_id', $test->id)
                ->where('student_id', $studentId)
                ->where('is_valid', true)
                ->count();

            if ($attemptCount >= 1 && !$assignment->can_retry) {
                return response()->json(['error' => 'No remaining attempts', 'message' => 'Aucune tentative restante.'], 403);
            }

            // Atomically consume retry permission if this is a retry
            if ($attemptCount >= 1 && $assignment->can_retry) {
                $assignment->update(['can_retry' => false]);
            }

            $attempt = TestAttempt::create([
                'test_id'        => $test->id,
                'student_id'     => $studentId,
                'attempt_number' => $attemptCount + 1,
                'started_at'     => now(),
                'is_valid'       => true,
            ]);

            return response()->json([
                'attempt_id' => $attempt->id,
            ]);
        });
    }

    /** Verify attempt ownership, validity (not invalidated by teacher/admin), active test & unlocked assignment */
    protected function guardAttemptWritable(Request $request, TestAttempt $attempt): ?\Illuminate\Http\JsonResponse
    {
        if ((int) $attempt->student_id !== (int) $request->user()->id) {
            return response()->json(['error' => 'Not allowed', 'message' => 'Accès interdit.'], 403);
        }

        if (!$attempt->is_valid) {
            return response()->json([
                'error'   => 'Attempt invalidated',
                'message' => "Cette tentative a été invalidée par l'enseignant ou l'administration.",
            ], 403);
        }

        if ($attempt->completed_at !== null) {
            return response()->json([
                'error'   => 'Already submitted',
                'message' => 'Cette tentative est déjà terminée.',
                'score'   => $attempt->score,
            ], 409);
        }

        $test = $attempt->test;
        if (!$test || !$test->is_active) {
            return response()->json([
                'error'   => 'Test inactive',
                'message' => "Ce test n'est plus actif.",
            ], 403);
        }

        $isLocked = TestAssignment::where('test_id', $test->id)
            ->where('student_id', $attempt->student_id)
            ->where('is_locked', true)
            ->exists();

        if ($isLocked) {
            return response()->json([
                'error'   => 'Assignment locked',
                'message' => 'Votre accès à ce test est verrouillé.',
            ], 403);
        }

        return null;
    }

    /** Load attempt data (test + questions WITHOUT correct_answer + real remaining timer) */
    public function getAttempt(Request $request, TestAttempt $attempt)
    {
        if ($err = $this->guardAttemptWritable($request, $attempt)) {
            return $err;
        }

        $test = $attempt->test;
        $remaining = $this->remainingSeconds($attempt, $test);

        // TestQuestion hides `correct_answer` via $hidden, and we select explicit safe columns
        $questions = $test->questions()
            ->select(['id', 'test_id', 'statement', 'options', 'order', 'images', 'categories', 'difficulty'])
            ->orderBy('order')
            ->get();

        return response()->json([
            'test'              => $test,
            'questions'         => \App\Http\Resources\StudentTestQuestionResource::collection($questions)->resolve(),
            'remaining_seconds' => $remaining,
        ]);
    }

    /** Save answer for a question */
    public function saveAnswer(Request $request, TestAttempt $attempt)
    {
        if ($err = $this->guardAttemptWritable($request, $attempt)) {
            return $err;
        }

        $test = $attempt->test;
        if ($this->isAttemptExpired($attempt, $test, graceSeconds: 15)) {
            return response()->json(['error' => 'Time expired', 'message' => 'Le temps imparti est écoulé.'], 422);
        }

        $data = $request->validate([
            'question_id' => ['required', 'integer'],
            'answer'      => ['required'],
        ]);

        // Ensure question belongs to this attempt's test
        $question = $test->questions()->whereKey((int) $data['question_id'])->first();
        if (!$question) {
            return response()->json(['message' => 'Question invalide pour ce test.'], 422);
        }

        $studentAnswer = is_scalar($data['answer']) ? (string) $data['answer'] : json_encode($data['answer']);
        $expected = $question->correct_answer;
        $isCorrect = $expected !== null && (string) $expected === $studentAnswer;

        TestAttemptAnswer::updateOrCreate(
            [
                'attempt_id'  => $attempt->id,
                'question_id' => $question->id,
            ],
            [
                'student_answer' => $studentAnswer,
                'is_correct'     => $isCorrect,
            ]
        );

        return response()->json(['message' => 'Saved']);
    }

    /** Submit attempt (atomic transaction with lockForUpdate, never overrides teacher invalidation) */
    public function submitAttempt(Request $request, TestAttempt $attempt)
    {
        return DB::transaction(function () use ($request, $attempt) {
            /** @var TestAttempt $lockedAttempt */
            $lockedAttempt = TestAttempt::query()->whereKey($attempt->id)->lockForUpdate()->firstOrFail();

            if ($err = $this->guardAttemptWritable($request, $lockedAttempt)) {
                return $err;
            }

            $test = $lockedAttempt->test;

            // Preload all questions once to avoid N+1 inside grading loop
            $questions = $test->questions()->get()->keyBy('id');
            $answers = TestAttemptAnswer::where('attempt_id', $lockedAttempt->id)->get();
            $correct = 0;

            foreach ($answers as $a) {
                $question = $questions->get($a->question_id);
                if ($question) {
                    $expected = $question->correct_answer;
                    $isCorrect = $expected !== null && (string) $expected === (string) $a->student_answer;
                    if ($isCorrect) {
                        $correct++;
                    }
                    if ($a->is_correct !== $isCorrect) {
                        $a->update(['is_correct' => $isCorrect]);
                    }
                }
            }

            $totalQuestions = (int) $test->total_questions > 0
                ? (int) $test->total_questions
                : max(1, $questions->count());

            $gradeValue = (float) ($test->grade_value ?? 20);
            $score = round(($correct / $totalQuestions) * $gradeValue, 2);

            $lockedAttempt->update([
                'score'        => $score,
                'completed_at' => now(),
            ]);

            return response()->json(['message' => 'Submitted', 'score' => $score]);
        });
    }

    /** View result */
    public function result(Request $request, Test $test)
    {
        $studentId = $request->user()->id;

        $attempt = TestAttempt::where('test_id', $test->id)
            ->where('student_id', $studentId)
            ->latest()
            ->first();

        return response()->json($attempt);
    }

    private function remainingSeconds(TestAttempt $attempt, Test $test): int
    {
        $totalSeconds = max(60, ((int) ($test->global_time_minutes ?? 60)) * 60);
        $startedAt = $attempt->started_at ?? $attempt->created_at;

        if (!$startedAt) {
            return $totalSeconds;
        }

        $elapsed = (int) $startedAt->diffInSeconds(now(), false);
        return max(0, $totalSeconds - max(0, $elapsed));
    }

    private function isAttemptExpired(TestAttempt $attempt, Test $test, int $graceSeconds = 0): bool
    {
        $totalSeconds = max(60, ((int) ($test->global_time_minutes ?? 60)) * 60);
        $startedAt = $attempt->started_at ?? $attempt->created_at;

        if (!$startedAt) {
            return false;
        }

        return $startedAt->copy()->addSeconds($totalSeconds + $graceSeconds)->isPast();
    }
}
