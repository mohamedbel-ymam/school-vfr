<?php

namespace App\Http\Controllers\Api\Academy;

use App\Http\Controllers\Controller;
use App\Models\AcademyHelpAccess;
use App\Models\AcademyRiddleAttempt;
use App\Models\AcademySession;
use App\Models\AcademySessionTask;
use App\Models\AcademyTaskSubmission;
use App\Models\AcademyTrack;
use App\Models\AcademyXpPenalty;
use App\Models\User;
use App\Services\Academy\AcademyAccessService;
use App\Services\Academy\AcademyGamificationService;
use App\Services\Academy\AcademyHelpService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AcademyStudentController extends Controller
{
    public function __construct(
        protected AcademyAccessService $accessService,
        protected AcademyGamificationService $gamification,
        protected AcademyHelpService $helpService
    ) {}

    /**
     * Lightweight eligibility check for Student Sidebar & route guard.
     * Only students enrolled AND approved in the Informatique space get `eligible: true`.
     */
    public function access(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $eligible = $this->accessService->isEligibleStudent($user);

        return response()->json([
            'eligible'    => $eligible,
            'restricted'  => $eligible ? (bool) $user->academy_restricted : false,
            'level_stats' => $eligible ? $this->gamification->levelStats((int) $user->academy_xp_points) : null,
        ]);
    }

    /**
     * List active Academy tracks and sessions for an eligible Informatique student.
     * - Locked sessions appear with `unlocked: false` and ZERO leaked content (no memo, no riddle, no tasks).
     * - `teacher_guide` and `accepted_answers` are NEVER exposed.
     */
    public function tracks(Request $request): JsonResponse
    {
        /** @var User $student */
        $student = $request->user();
        $this->abortUnlessEligible($student);

        $groupIds = collect([$student->group_id])
            ->merge($student->groups()->pluck('groups.id'))
            ->filter()
            ->map(fn ($id) => (int) $id)
            ->unique()
            ->values()
            ->all();

        $tracks = AcademyTrack::query()
            ->where('is_active', true)
            ->with([
                'sessions' => fn ($q) => $q->where('is_published', true)
                    ->orderBy('order_index')
                    ->orderBy('id')
                    ->with(['accessRules', 'tasks' => fn ($tq) => $tq->where('is_active', true)->select('id', 'academy_session_id', 'xp_reward')]),
            ])
            ->orderBy('order_index')
            ->orderBy('id')
            ->get();

        // Preload student's solved riddles & validated task IDs in 2 fast queries
        $solvedSessionIds = AcademyRiddleAttempt::query()
            ->where('student_id', $student->id)
            ->where('is_correct', true)
            ->pluck('academy_session_id')
            ->flip()
            ->all();

        $submissionsByTask = AcademyTaskSubmission::query()
            ->where('student_id', $student->id)
            ->get(['academy_task_id', 'status'])
            ->keyBy('academy_task_id');

        $tracksPayload = $tracks->map(function (AcademyTrack $track) use (
            $student,
            $groupIds,
            $solvedSessionIds,
            $submissionsByTask
        ) {
            $sessionsPayload = $track->sessions->map(function (AcademySession $s) use (
                $student,
                $groupIds,
                $solvedSessionIds,
                $submissionsByTask
            ) {
                $access = $this->accessService->resolveSessionAccessForStudent(
                    $student,
                    $s->id,
                    $s->accessRules,
                    $groupIds,
                    true
                );

                $totalTasks = $s->tasks->count();
                $validatedTasks = 0;
                $pendingTasks = 0;

                foreach ($s->tasks as $t) {
                    $sub = $submissionsByTask->get($t->id);
                    if ($sub?->status === AcademyTaskSubmission::STATUS_VALIDATED) {
                        $validatedTasks++;
                    } elseif ($sub?->status === AcademyTaskSubmission::STATUS_PENDING_REVIEW) {
                        $pendingTasks++;
                    }
                }

                return [
                    'id'               => $s->id,
                    'order_index'      => $s->order_index,
                    'title'            => $s->title,
                    'duration_minutes' => $s->duration_minutes,
                    'unlocked'         => $access['unlocked'],
                    'lock_reason'      => $access['unlocked'] ? null : $access['reason'],
                    'riddle_solved'    => isset($solvedSessionIds[$s->id]),
                    'total_tasks'      => $totalTasks,
                    'validated_tasks'  => $validatedTasks,
                    'pending_tasks'    => $pendingTasks,
                ];
            })->values();

            $unlockedCount = $sessionsPayload->where('unlocked', true)->count();

            return [
                'id'             => $track->id,
                'title'          => $track->title,
                'slug'           => $track->slug,
                'description'    => $track->description,
                'language'       => $track->language,
                'color'          => $track->color,
                'unlocked_count' => $unlockedCount,
                'total_sessions' => $sessionsPayload->count(),
                'sessions'       => $sessionsPayload,
            ];
        })->values();

        $totalValidated = $submissionsByTask->where('status', AcademyTaskSubmission::STATUS_VALIDATED)->count();

        $recentPenalties = AcademyXpPenalty::query()
            ->where('student_id', $student->id)
            ->with(['teacher:id,firstname,lastname', 'task:id,title'])
            ->orderByDesc('created_at')
            ->limit(5)
            ->get()
            ->map(fn (AcademyXpPenalty $p) => [
                'id'           => $p->id,
                'base_xp'      => (int) $p->base_xp,
                'penalty_xp'   => (int) $p->penalty_xp,
                'reason'       => $p->reason,
                'task_title'   => $p->task?->title,
                'teacher_name' => $p->teacher ? trim("{$p->teacher->firstname} {$p->teacher->lastname}") : 'Professeur',
                'created_at'   => optional($p->created_at)->toIso8601String(),
            ])
            ->values();

        return response()->json([
            'restricted'        => (bool) $student->academy_restricted,
            'level_stats'       => $this->gamification->levelStats((int) $student->academy_xp_points),
            'validated_quests'  => $totalValidated,
            'solved_riddles'    => count($solvedSessionIds),
            'recent_penalties'  => $recentPenalties,
            'tracks'            => $tracksPayload,
        ]);
    }

    /**
     * Load a single UNLOCKED session workspace for the student:
     * - Sanitized logic riddle (NO accepted_answers; explanation only if solved; 1-min cooldown after 5 tries)
     * - Student synthetic memo (Markdown)
     * - Paid targeted session documentation (`session_docs`, XP-gated, F12-safe)
     * - Ordered tasks grouped by tier with student submission status, 5-min revision cooldown & fraud feedback
     * - NEVER includes `teacher_guide`!
     */
    public function showSession(Request $request, AcademySession $session): JsonResponse
    {
        /** @var User $student */
        $student = $request->user();
        $this->abortUnlessEligible($student);

        $session->loadMissing('track:id,title,slug,language,color,is_active');
        if (!$session->is_published || !$session->track?->is_active) {
            return response()->json(['message' => 'Cette séance n\'est pas disponible.'], 403);
        }

        $access = $this->accessService->resolveSessionAccessForStudent($student, $session->id);
        if (!$access['unlocked']) {
            return response()->json([
                'message'     => $access['reason'] === 'student_restricted'
                    ? "Votre accès à l'Académie Pratique est temporairement restreint par votre professeur."
                    : "Cette séance est encore verrouillée par votre professeur.",
                'lock_reason' => $access['reason'],
            ], 403);
        }

        $session->load([
            'track:id,title,slug,language,color',
            'debugGuides',
            'sessionDocs',
            'tasks' => fn ($q) => $q->where('is_active', true)
                ->with('hints')
                ->orderBy('order_index')
                ->orderBy('id'),
        ]);

        // Preload student group IDs + help access gates (default CLOSED until teacher opens!)
        $studentGroupIds = collect([$student->group_id])
            ->merge($student->groups()->pluck('groups.id'))
            ->filter()
            ->map(fn ($id) => (int) $id)
            ->unique()
            ->values()
            ->all();

        $debugCenterOpen = $this->helpService->isDebugCenterOpenForStudent(
            $student,
            $session->id,
            $studentGroupIds
        );

        $taskIds = $session->tasks->pluck('id')->map(fn ($id) => (int) $id)->all();
        $taskHelpAccessByTask = empty($taskIds)
            ? collect()
            : AcademyHelpAccess::query()
                ->whereIn('academy_session_task_id', $taskIds)
                ->get()
                ->groupBy('academy_session_task_id');

        // Preload all help resource unlock states (debug_guides + session_docs + task_hints) in ONE query (strict F12 anti-cheat)
        $allHelpIds = $session->debugGuides->pluck('id')
            ->merge($session->sessionDocs->pluck('id'))
            ->merge($session->tasks->flatMap(fn (AcademySessionTask $t) => $t->hints->pluck('id')))
            ->map(fn ($id) => (int) $id)
            ->unique()
            ->values()
            ->all();

        $unlockedHelpMap = $this->helpService->unlockedMapForStudent($student->id, $allHelpIds);

        // If teacher has NOT opened Debug Center -> return empty list (never leak guides!)
        $debugGuidesPayload = $debugCenterOpen
            ? $session->debugGuides
                ->map(fn ($res) => $this->helpService->formatForStudent($res, $unlockedHelpMap))
                ->values()
            : collect();

        // Targeted paid documentation for this session (always listed when session is unlocked, content hidden until XP paid!)
        $sessionDocsPayload = $session->sessionDocs
            ->map(fn ($res) => $this->helpService->formatForStudent($res, $unlockedHelpMap))
            ->values();

        // Riddle state + 5-attempts / 1-min cooldown for this student (NEVER expose accepted_answers!)
        $solvedAttempt = AcademyRiddleAttempt::query()
            ->where('academy_session_id', $session->id)
            ->where('student_id', $student->id)
            ->where('is_correct', true)
            ->first();

        $attemptsCount = AcademyRiddleAttempt::query()
            ->where('academy_session_id', $session->id)
            ->where('student_id', $student->id)
            ->count();

        $riddleCooldown = $solvedAttempt
            ? [
                'failed_attempts'            => 0,
                'attempts_in_block'          => 0,
                'attempts_remaining'         => AcademyGamificationService::RIDDLE_ATTEMPTS_PER_BLOCK,
                'cooldown_remaining_seconds' => 0,
                'locked_until'               => null,
            ]
            : $this->gamification->getRiddleCooldownState($session->id, $student->id);

        $rawRiddle = $session->logic_riddle;
        $sanitizedRiddle = null;
        if (is_array($rawRiddle) && !empty($rawRiddle['question'] ?? $rawRiddle['prompt'] ?? null)) {
            $sanitizedRiddle = [
                'title'                      => $rawRiddle['title'] ?? 'Énigme logique du jour',
                'question'                   => $rawRiddle['question'] ?? $rawRiddle['prompt'],
                'hint'                       => $rawRiddle['hint'] ?? ($rawRiddle['hints'][0] ?? null),
                'hints'                      => is_array($rawRiddle['hints'] ?? null)
                    ? $rawRiddle['hints']
                    : (!empty($rawRiddle['hint']) ? [$rawRiddle['hint']] : []),
                'xp_reward'                  => (int) ($rawRiddle['xp_reward'] ?? 30),
                'solved'                     => (bool) $solvedAttempt,
                'xp_awarded'                 => (int) ($solvedAttempt?->xp_awarded ?? 0),
                'attempts_count'             => $attemptsCount,
                'attempts_in_block'          => $riddleCooldown['attempts_in_block'],
                'attempts_remaining'         => $riddleCooldown['attempts_remaining'],
                'max_attempts_per_block'     => AcademyGamificationService::RIDDLE_ATTEMPTS_PER_BLOCK,
                'cooldown_remaining_seconds' => $riddleCooldown['cooldown_remaining_seconds'],
                'locked_until'               => $riddleCooldown['locked_until'],
                'explanation'                => $solvedAttempt ? ($rawRiddle['explanation'] ?? null) : null,
            ];
        }

        // Student's submissions for this session's tasks
        $submissions = AcademyTaskSubmission::query()
            ->where('student_id', $student->id)
            ->whereIn('academy_task_id', $taskIds)
            ->get()
            ->keyBy('academy_task_id');

        $earnedSessionXp = (int) ($solvedAttempt?->xp_awarded ?? 0);
        $totalSessionXp  = (int) ($sanitizedRiddle['xp_reward'] ?? 0);
        $validatedCount  = 0;

        $tasksPayload = $session->tasks->map(function (AcademySessionTask $t) use (
            $student,
            $studentGroupIds,
            $taskHelpAccessByTask,
            $submissions,
            $unlockedHelpMap,
            &$earnedSessionXp,
            &$totalSessionXp,
            &$validatedCount
        ) {
            $sub = $submissions->get($t->id);
            $totalSessionXp += (int) $t->xp_reward;

            if ($sub?->status === AcademyTaskSubmission::STATUS_VALIDATED) {
                $validatedCount++;
                $earnedSessionXp += (int) $sub->xp_awarded;
            }

            $hintsOpen = $this->helpService->isTaskHintsOpenForStudent(
                $student,
                (int) $t->id,
                $studentGroupIds,
                $taskHelpAccessByTask->get($t->id, collect())
            );

            $hintsPayload = $hintsOpen
                ? $t->hints
                    ->map(fn ($res) => $this->helpService->formatForStudent($res, $unlockedHelpMap))
                    ->values()
                : collect();

            $taskCooldown = $this->gamification->getTaskCooldownState($sub);

            return [
                'id'           => $t->id,
                'order_index'  => $t->order_index,
                'tier'         => $t->tier,
                'title'        => $t->title,
                'description'  => $t->description,
                'xp_reward'    => (int) $t->xp_reward,
                'starter_hint' => $t->starter_hint,
                'has_hints'    => $t->hints->isNotEmpty(),
                'hints_open'   => $hintsOpen,
                'hints'        => $hintsPayload,
                'submission'   => $sub ? [
                    'id'                         => $sub->id,
                    'status'                     => $sub->status,
                    'submission_text'            => $sub->submission_text,
                    'teacher_feedback'           => $sub->teacher_feedback,
                    'is_fraud'                   => (bool) $sub->is_fraud,
                    'fraud_penalty_xp'           => (int) ($sub->fraud_penalty_xp ?? 0),
                    'xp_awarded'                 => (int) $sub->xp_awarded,
                    'submitted_at'               => optional($sub->submitted_at)->toIso8601String(),
                    'reviewed_at'                => optional($sub->reviewed_at)->toIso8601String(),
                    'resubmit_available_at'      => $taskCooldown['resubmit_available_at'],
                    'cooldown_remaining_seconds' => $taskCooldown['cooldown_remaining_seconds'],
                ] : null,
            ];
        })->values();

        return response()->json([
            'session' => [
                'id'                => $session->id,
                'track'             => $session->track,
                'order_index'       => $session->order_index,
                'title'             => $session->title,
                'duration_minutes'  => $session->duration_minutes,
                'logic_riddle'      => $sanitizedRiddle,
                'student_memo'      => $session->student_memo,
                'has_debug_guides'  => $session->debugGuides->isNotEmpty(),
                'debug_center_open' => $debugCenterOpen,
                'debug_guides'      => $debugGuidesPayload,
                'session_docs'      => $sessionDocsPayload,
                'tasks'             => $tasksPayload,
                // NOTE: `teacher_guide` is strictly NEVER included here!
            ],
            'progress' => [
                'total_tasks'       => $session->tasks->count(),
                'validated_tasks'   => $validatedCount,
                'earned_session_xp' => $earnedSessionXp,
                'total_session_xp'  => $totalSessionXp,
            ],
            'level_stats' => $this->gamification->levelStats((int) $student->academy_xp_points),
        ]);
    }

    /**
     * Student submits an answer to the session's logic riddle (+immediate XP if correct).
     */
    public function submitRiddle(Request $request, AcademySession $session): JsonResponse
    {
        /** @var User $student */
        $student = $request->user();
        $this->abortUnlessEligible($student);

        $session->loadMissing('track:id,is_active');
        if (!$session->is_published || !$session->track?->is_active) {
            return response()->json(['message' => 'Cette séance n\'est pas disponible.'], 403);
        }

        $access = $this->accessService->resolveSessionAccessForStudent($student, $session->id);
        if (!$access['unlocked']) {
            return response()->json(['message' => 'Cette séance est verrouillée.'], 403);
        }

        $data = $request->validate([
            'answer' => ['required', 'string', 'max:500'],
        ]);

        $result = $this->gamification->submitRiddleAttempt($student, $session, $data['answer']);

        if ($result['is_correct']) {
            $message = $result['already_solved']
                ? 'Tu avais déjà résolu cette énigme !'
                : "Bravo ! Bonne réponse ! +{$result['xp_awarded']} XP gagnés !";
        } elseif (($result['cooldown_remaining_seconds'] ?? 0) > 0) {
            $message = "5 tentatives atteintes ! Pause obligatoire de 1 minute avant de réessayer — profite-en pour bien relire l'énoncé.";
        } else {
            $rem = (int) ($result['attempts_remaining'] ?? 0);
            $message = "Pas encore ! Relis bien l'énoncé ({$rem} essai" . ($rem > 1 ? 's' : '') . " restant" . ($rem > 1 ? 's' : '') . " avant une pause d'1 min).";
        }

        return response()->json([
            'message' => $message,
            'data'    => $result,
        ]);
    }

    /**
     * Student submits a task to enter the teacher's live validation queue.
     */
    public function submitTask(Request $request, AcademySessionTask $task): JsonResponse
    {
        /** @var User $student */
        $student = $request->user();
        $this->abortUnlessEligible($student);

        $task->loadMissing('session.track:id,is_active');
        if (!$task->is_active || !$task->session?->is_published || !$task->session?->track?->is_active) {
            return response()->json(['message' => 'Cette quête n\'est pas disponible.'], 403);
        }

        $access = $this->accessService->resolveSessionAccessForStudent($student, (int) $task->academy_session_id);
        if (!$access['unlocked']) {
            return response()->json(['message' => 'La séance de cette quête est verrouillée.'], 403);
        }

        $data = $request->validate([
            'submission_text' => ['nullable', 'string', 'max:20000'],
        ]);

        $submission = $this->gamification->submitTask(
            $student,
            $task,
            $data['submission_text'] ?? null
        );

        return response()->json([
            'message' => $submission->status === AcademyTaskSubmission::STATUS_VALIDATED
                ? 'Cette quête est déjà validée !'
                : 'Quête envoyée au professeur pour validation !',
            'data'    => $submission,
        ]);
    }

    protected function abortUnlessEligible(User $student): void
    {
        if (!$this->accessService->isEligibleStudent($student)) {
            abort(
                response()->json([
                    'message' => "L'Académie Pratique est réservée exclusivement aux étudiants inscrits et validés dans l'espace informatique.",
                    'code'    => 'not_enrolled_informatique',
                ], 403)
            );
        }
    }
}
