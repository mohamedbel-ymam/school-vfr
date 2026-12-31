<?php

namespace App\Services\Academy;

use App\Models\AcademyRiddleAttempt;
use App\Models\AcademySession;
use App\Models\AcademySessionTask;
use App\Models\AcademyTaskSubmission;
use App\Models\AcademyXpPenalty;
use App\Models\User;
use App\Support\NameNormalizer;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AcademyGamificationService
{
    /** Mandatory wait time after a teacher returns a task (`needs_revision` / `fraud`) */
    public const TASK_REVISION_COOLDOWN_SECONDS = 300; // 5 minutes

    /** Riddle anti-spam: after 5 wrong attempts in a block, student must wait 1 minute */
    public const RIDDLE_ATTEMPTS_PER_BLOCK = 5;
    public const RIDDLE_COOLDOWN_SECONDS   = 60; // 1 minute

    /**
     * Level thresholds: [level => [min_xp, title]].
     */
    public const LEVELS = [
        1 => ['xp' => 0,    'title' => 'Apprenti Codeur'],
        2 => ['xp' => 150,  'title' => 'Explorateur Logique'],
        3 => ['xp' => 350,  'title' => 'Bâtisseur Web & Python'],
        4 => ['xp' => 650,  'title' => 'Artisan Algorithme'],
        5 => ['xp' => 1050, 'title' => 'Architecte Junior'],
        6 => ['xp' => 1550, 'title' => 'Maître Débugueur'],
        7 => ['xp' => 2200, 'title' => 'Champion Académie'],
        8 => ['xp' => 3000, 'title' => 'Légende du Code'],
    ];

    /**
     * Compute gamified level & progress bar stats from a student's signed XP balance.
     * Negative XP is preserved transparently (e.g. after a 2x fraud sanction).
     *
     * @return array{xp_points: int, is_negative: bool, level: int, level_title: string, current_level_xp: int, next_level_xp: ?int, progress_percent: int}
     */
    public function levelStats(int $xp): array
    {
        $effectiveXp  = max(0, $xp);
        $currentLevel = 1;
        $currentData  = self::LEVELS[1];
        $nextXp       = self::LEVELS[2]['xp'];

        $keys = array_keys(self::LEVELS);
        foreach ($keys as $idx => $lvl) {
            if ($effectiveXp >= self::LEVELS[$lvl]['xp']) {
                $currentLevel = $lvl;
                $currentData  = self::LEVELS[$lvl];
                $nextKey      = $keys[$idx + 1] ?? null;
                $nextXp       = $nextKey !== null ? self::LEVELS[$nextKey]['xp'] : null;
            }
        }

        if ($xp < 0) {
            $progress = 0;
        } elseif ($nextXp === null) {
            $progress = 100;
        } else {
            $span = max(1, $nextXp - $currentData['xp']);
            $progress = (int) min(100, max(0, round((($effectiveXp - $currentData['xp']) / $span) * 100)));
        }

        return [
            'xp_points'        => $xp,
            'is_negative'      => $xp < 0,
            'level'            => $currentLevel,
            'level_title'      => $currentData['title'],
            'current_level_xp' => $currentData['xp'],
            'next_level_xp'    => $nextXp,
            'progress_percent' => $progress,
        ];
    }

    /**
     * Compute riddle cooldown state for a student on a session:
     * Every 5 failed attempts triggers a mandatory 60-second pause.
     *
     * @return array{failed_attempts: int, attempts_in_block: int, attempts_remaining: int, cooldown_remaining_seconds: int, locked_until: ?string}
     */
    public function getRiddleCooldownState(int $sessionId, int $studentId, ?Carbon $now = null): array
    {
        $now = $now ?? now();

        $failedQuery = AcademyRiddleAttempt::query()
            ->where('academy_session_id', $sessionId)
            ->where('student_id', $studentId)
            ->where('is_correct', false);

        $failedCount = (int) (clone $failedQuery)->count();
        $blockSize   = self::RIDDLE_ATTEMPTS_PER_BLOCK;

        $cooldownRemaining = 0;
        $lockedUntil       = null;

        if ($failedCount >= $blockSize && ($failedCount % $blockSize) === 0) {
            $lastFailed = (clone $failedQuery)->orderByDesc('created_at')->orderByDesc('id')->first();
            if ($lastFailed && $lastFailed->created_at) {
                $until = $lastFailed->created_at->copy()->addSeconds(self::RIDDLE_COOLDOWN_SECONDS);
                if ($now->lt($until)) {
                    $cooldownRemaining = (int) $now->diffInSeconds($until);
                    $lockedUntil       = $until->toIso8601String();
                }
            }
        }

        $inBlock = $cooldownRemaining > 0 ? $blockSize : ($failedCount % $blockSize);

        return [
            'failed_attempts'            => $failedCount,
            'attempts_in_block'          => $inBlock,
            'attempts_remaining'         => max(0, $blockSize - $inBlock),
            'cooldown_remaining_seconds' => $cooldownRemaining,
            'locked_until'               => $lockedUntil,
        ];
    }

    /**
     * Compute 5-minute revision cooldown state for a student's returned task submission.
     *
     * @return array{cooldown_remaining_seconds: int, resubmit_available_at: ?string}
     */
    public function getTaskCooldownState(?AcademyTaskSubmission $submission, ?Carbon $now = null): array
    {
        $now = $now ?? now();

        if (!$submission || $submission->status !== AcademyTaskSubmission::STATUS_NEEDS_REVISION) {
            return [
                'cooldown_remaining_seconds' => 0,
                'resubmit_available_at'      => null,
            ];
        }

        $availableAt = $submission->resubmit_available_at
            ?? ($submission->reviewed_at
                ? $submission->reviewed_at->copy()->addSeconds(self::TASK_REVISION_COOLDOWN_SECONDS)
                : null);

        if (!$availableAt || $now->gte($availableAt)) {
            return [
                'cooldown_remaining_seconds' => 0,
                'resubmit_available_at'      => null,
            ];
        }

        return [
            'cooldown_remaining_seconds' => (int) $now->diffInSeconds($availableAt),
            'resubmit_available_at'      => $availableAt->toIso8601String(),
        ];
    }

    /**
     * Evaluate a student's logic riddle answer and immediately award XP on first correct solve.
     * Enforces a mandatory 1-minute cooldown after every 5 failed attempts.
     *
     * @return array<string, mixed>
     */
    public function submitRiddleAttempt(User $student, AcademySession $session, string $answerText): array
    {
        $riddle = $session->logic_riddle;
        if (!is_array($riddle) || empty($riddle['accepted_answers'])) {
            throw ValidationException::withMessages([
                'answer' => ["Cette séance ne comporte pas d'énigme logique active."],
            ]);
        }

        $trimmed = trim($answerText);
        if ($trimmed === '') {
            throw ValidationException::withMessages([
                'answer' => ['Veuillez saisir une réponse.'],
            ]);
        }

        $isCorrect = $this->matchesRiddleAnswer(
            $trimmed,
            $riddle['accepted_answers'],
            (bool) ($riddle['case_sensitive'] ?? false)
        );
        $xpReward = max(5, (int) ($riddle['xp_reward'] ?? 30));

        return DB::transaction(function () use ($student, $session, $trimmed, $isCorrect, $xpReward, $riddle) {
            /** @var User $lockedStudent */
            $lockedStudent = User::query()->whereKey($student->id)->lockForUpdate()->firstOrFail();

            $existingCorrect = AcademyRiddleAttempt::query()
                ->where('academy_session_id', $session->id)
                ->where('student_id', $student->id)
                ->where('is_correct', true)
                ->first();

            if ($existingCorrect) {
                $rank = $this->computeRiddleRank($session->id, $existingCorrect);

                return [
                    'is_correct'                 => true,
                    'already_solved'             => true,
                    'xp_awarded'                 => 0,
                    'rank'                       => $rank,
                    'explanation'                => $riddle['explanation'] ?? null,
                    'cooldown_remaining_seconds' => 0,
                    'locked_until'               => null,
                    'attempts_remaining'         => self::RIDDLE_ATTEMPTS_PER_BLOCK,
                    'level_stats'                => $this->levelStats((int) $lockedStudent->academy_xp_points),
                ];
            }

            // Anti-spam check: after 5 failed attempts, enforce 1-minute cooldown
            $cooldown = $this->getRiddleCooldownState($session->id, $student->id);
            if ($cooldown['cooldown_remaining_seconds'] > 0) {
                $secs = $cooldown['cooldown_remaining_seconds'];
                abort(
                    response()->json([
                        'message'                    => "Trop de tentatives (5 essais). Attends encore {$secs} seconde(s) avant de réessayer l'énigme.",
                        'code'                       => 'riddle_cooldown',
                        'retry_after_seconds'        => $secs,
                        'cooldown_remaining_seconds' => $secs,
                        'locked_until'               => $cooldown['locked_until'],
                    ], 429)
                );
            }

            $awarded = $isCorrect ? $xpReward : 0;

            $attempt = AcademyRiddleAttempt::create([
                'academy_session_id' => $session->id,
                'student_id'         => $student->id,
                'answer_text'        => mb_substr($trimmed, 0, 500),
                'is_correct'         => $isCorrect,
                'xp_awarded'         => $awarded,
                'solved_at'          => $isCorrect ? now() : null,
            ]);

            if ($isCorrect && $awarded > 0) {
                $lockedStudent->increment('academy_xp_points', $awarded);
                $lockedStudent->refresh();
            }

            $rank = $isCorrect ? $this->computeRiddleRank($session->id, $attempt) : null;
            $postCooldown = $isCorrect
                ? [
                    'failed_attempts'            => 0,
                    'attempts_in_block'          => 0,
                    'attempts_remaining'         => self::RIDDLE_ATTEMPTS_PER_BLOCK,
                    'cooldown_remaining_seconds' => 0,
                    'locked_until'               => null,
                ]
                : $this->getRiddleCooldownState($session->id, $student->id);

            return [
                'is_correct'                 => $isCorrect,
                'already_solved'             => false,
                'xp_awarded'                 => $awarded,
                'rank'                       => $rank,
                'explanation'                => $isCorrect ? ($riddle['explanation'] ?? null) : null,
                'failed_attempts'            => $postCooldown['failed_attempts'],
                'attempts_in_block'          => $postCooldown['attempts_in_block'],
                'attempts_remaining'         => $postCooldown['attempts_remaining'],
                'cooldown_remaining_seconds' => $postCooldown['cooldown_remaining_seconds'],
                'locked_until'               => $postCooldown['locked_until'],
                'level_stats'                => $this->levelStats((int) $lockedStudent->academy_xp_points),
            ];
        });
    }

    /**
     * Student submits a practical task for teacher 1-click validation.
     * Enforces mandatory 5-minute cooldown after teacher returns feedback (`needs_revision`).
     */
    public function submitTask(User $student, AcademySessionTask $task, ?string $submissionText = null): AcademyTaskSubmission
    {
        return DB::transaction(function () use ($student, $task, $submissionText) {
            $existing = AcademyTaskSubmission::query()
                ->where('academy_task_id', $task->id)
                ->where('student_id', $student->id)
                ->lockForUpdate()
                ->first();

            if ($existing && $existing->status === AcademyTaskSubmission::STATUS_VALIDATED) {
                return $existing;
            }

            // Enforce mandatory 5-minute revision wait after teacher returns the task
            if ($existing && $existing->status === AcademyTaskSubmission::STATUS_NEEDS_REVISION) {
                $cooldown = $this->getTaskCooldownState($existing);
                if ($cooldown['cooldown_remaining_seconds'] > 0) {
                    $secs = $cooldown['cooldown_remaining_seconds'];
                    $mins = intdiv($secs, 60);
                    $remS = $secs % 60;
                    $fmt  = sprintf('%d:%02d', $mins, $remS);

                    abort(
                        response()->json([
                            'message'                    => "Prends le temps de relire la remarque du professeur et corriger ton code. Tu pourras renvoyer cette tâche dans {$fmt}.",
                            'code'                       => 'task_revision_cooldown',
                            'cooldown_remaining_seconds' => $secs,
                            'resubmit_available_at'      => $cooldown['resubmit_available_at'],
                        ], 429)
                    );
                }
            }

            $cleanText = $submissionText !== null && trim($submissionText) !== ''
                ? trim($submissionText)
                : ($existing?->submission_text ?? null);

            if ($existing) {
                $existing->update([
                    'status'                => AcademyTaskSubmission::STATUS_PENDING_REVIEW,
                    'submission_text'       => $cleanText,
                    'submitted_at'          => now(),
                    'resubmit_available_at' => null,
                ]);

                return $existing->fresh();
            }

            return AcademyTaskSubmission::create([
                'academy_task_id' => $task->id,
                'student_id'      => $student->id,
                'status'          => AcademyTaskSubmission::STATUS_PENDING_REVIEW,
                'submission_text' => $cleanText,
                'xp_awarded'      => 0,
                'submitted_at'    => now(),
            ]);
        });
    }

    /**
     * Teacher reviews a student's task submission:
     * - `validate`: marks validated & awards XP atomically (idempotent — never double-credits).
     * - `reject` (`needs_revision`): sends back with teacher comment + mandatory 5-min cooldown.
     * - `fraud`: flags fraud, deducts 2x base XP (negative balance allowed!), logs penalty + 5-min cooldown.
     *
     * @return array<string, mixed>
     */
    public function reviewTaskSubmission(
        AcademyTaskSubmission $submission,
        User $teacher,
        string $decision,
        ?string $feedback = null,
        ?int $customBaseXp = null
    ): array {
        return DB::transaction(function () use ($submission, $teacher, $decision, $feedback, $customBaseXp) {
            /** @var AcademyTaskSubmission $locked */
            $locked = AcademyTaskSubmission::query()
                ->whereKey($submission->id)
                ->with('task')
                ->lockForUpdate()
                ->firstOrFail();

            /** @var User $student */
            $student = User::query()
                ->whereKey($locked->student_id)
                ->lockForUpdate()
                ->firstOrFail();

            $xpDelta = 0;
            $penalty = null;

            if ($decision === 'validate') {
                $taskXp = max(5, (int) ($locked->task?->xp_reward ?? 20));
                if ((int) $locked->xp_awarded === 0) {
                    $xpDelta = $taskXp;
                    $student->increment('academy_xp_points', $xpDelta);
                    $student->refresh();
                }

                $locked->update([
                    'status'                => AcademyTaskSubmission::STATUS_VALIDATED,
                    'teacher_feedback'      => $feedback !== null && trim($feedback) !== '' ? trim($feedback) : $locked->teacher_feedback,
                    'is_fraud'              => false,
                    'xp_awarded'            => (int) $locked->xp_awarded > 0 ? (int) $locked->xp_awarded : $taskXp,
                    'reviewed_by'           => $teacher->id,
                    'reviewed_at'           => now(),
                    'resubmit_available_at' => null,
                ]);
            } elseif ($decision === 'fraud') {
                $baseXp    = max(5, (int) ($customBaseXp ?? $locked->task?->xp_reward ?? 50));
                $penaltyXp = $baseXp * 2;
                $reason    = trim((string) ($feedback ?: 'Fraude détectée sur la soumission'));

                // Allow negative XP balance explicitly (e.g., 0 - 100 = -100)
                $student->academy_xp_points = (int) $student->academy_xp_points - $penaltyXp;
                $student->save();
                $student->refresh();

                $xpDelta = -$penaltyXp;

                $penalty = AcademyXpPenalty::create([
                    'student_id'                 => $student->id,
                    'teacher_id'                 => $teacher->id,
                    'academy_session_task_id'    => $locked->academy_task_id,
                    'academy_task_submission_id' => $locked->id,
                    'base_xp'                    => $baseXp,
                    'penalty_xp'                 => $penaltyXp,
                    'reason'                     => mb_substr($reason, 0, 500),
                ]);

                $now = now();
                $locked->update([
                    'status'                => AcademyTaskSubmission::STATUS_NEEDS_REVISION,
                    'teacher_feedback'      => $reason,
                    'is_fraud'              => true,
                    'fraud_penalty_xp'      => $penaltyXp,
                    'reviewed_by'           => $teacher->id,
                    'reviewed_at'           => $now,
                    'resubmit_available_at' => $now->copy()->addSeconds(self::TASK_REVISION_COOLDOWN_SECONDS),
                ]);
            } else {
                $now = now();
                $locked->update([
                    'status'                => AcademyTaskSubmission::STATUS_NEEDS_REVISION,
                    'teacher_feedback'      => $feedback !== null ? trim($feedback) : null,
                    'is_fraud'              => false,
                    'reviewed_by'           => $teacher->id,
                    'reviewed_at'           => $now,
                    'resubmit_available_at' => $now->copy()->addSeconds(self::TASK_REVISION_COOLDOWN_SECONDS),
                ]);
            }

            return [
                'submission'  => $locked->fresh(['task', 'student:id,firstname,lastname,academy_xp_points']),
                'xp_delta'    => $xpDelta,
                'penalty'     => $penalty,
                'student_xp'  => (int) $student->academy_xp_points,
                'level_stats' => $this->levelStats((int) $student->academy_xp_points),
            ];
        });
    }

    /**
     * Teacher standalone fraud sanction on any student from the Teacher Dashboard / Student Drawer.
     * Always deducts 2 * baseXp (negative XP balance explicitly allowed!).
     *
     * @return array<string, mixed>
     */
    public function applyStudentFraudPenalty(
        User $student,
        User $teacher,
        int $baseXp,
        string $reason,
        ?int $taskId = null
    ): array {
        $cleanBase   = max(1, $baseXp);
        $penaltyXp   = $cleanBase * 2;
        $cleanReason = trim($reason);

        return DB::transaction(function () use ($student, $teacher, $cleanBase, $penaltyXp, $cleanReason, $taskId) {
            /** @var User $lockedStudent */
            $lockedStudent = User::query()->whereKey($student->id)->lockForUpdate()->firstOrFail();

            $lockedStudent->academy_xp_points = (int) $lockedStudent->academy_xp_points - $penaltyXp;
            $lockedStudent->save();
            $lockedStudent->refresh();

            $penalty = AcademyXpPenalty::create([
                'student_id'              => $lockedStudent->id,
                'teacher_id'              => $teacher->id,
                'academy_session_task_id' => $taskId,
                'base_xp'                 => $cleanBase,
                'penalty_xp'              => $penaltyXp,
                'reason'                  => mb_substr($cleanReason, 0, 500),
            ]);

            return [
                'penalty'           => $penalty->load(['teacher:id,firstname,lastname', 'task:id,title']),
                'base_xp'           => $cleanBase,
                'penalty_xp'        => $penaltyXp,
                'academy_xp_points' => (int) $lockedStudent->academy_xp_points,
                'level_stats'       => $this->levelStats((int) $lockedStudent->academy_xp_points),
            ];
        });
    }

    /**
     * Teacher lifts / revokes a fraud XP penalty atomically:
     * - Refunds exact `penalty_xp` back to `users.academy_xp_points`
     * - Clears fraud flag & revision cooldown on any linked task submission
     * - Deletes the penalty record inside a locked transaction (prevents double-refund)
     *
     * @return array<string, mixed>
     */
    public function revokeFraudPenalty(AcademyXpPenalty $penalty, User $teacher): array
    {
        return DB::transaction(function () use ($penalty) {
            /** @var AcademyXpPenalty $lockedPenalty */
            $lockedPenalty = AcademyXpPenalty::query()
                ->whereKey($penalty->id)
                ->lockForUpdate()
                ->firstOrFail();

            /** @var User $lockedStudent */
            $lockedStudent = User::query()
                ->whereKey($lockedPenalty->student_id)
                ->lockForUpdate()
                ->firstOrFail();

            $refundXp = (int) $lockedPenalty->penalty_xp;
            $lockedStudent->academy_xp_points = (int) $lockedStudent->academy_xp_points + $refundXp;
            $lockedStudent->save();
            $lockedStudent->refresh();

            if ($lockedPenalty->academy_task_submission_id) {
                $submission = AcademyTaskSubmission::query()
                    ->whereKey($lockedPenalty->academy_task_submission_id)
                    ->lockForUpdate()
                    ->first();

                if ($submission && ($submission->is_fraud || (int) $submission->fraud_penalty_xp > 0)) {
                    $submission->update([
                        'is_fraud'              => false,
                        'fraud_penalty_xp'      => 0,
                        'resubmit_available_at' => null,
                        'teacher_feedback'      => 'Sanction de fraude levée par le professeur.',
                    ]);
                }
            } elseif ($lockedPenalty->academy_session_task_id) {
                $submission = AcademyTaskSubmission::query()
                    ->where('academy_task_id', $lockedPenalty->academy_session_task_id)
                    ->where('student_id', $lockedStudent->id)
                    ->where(function ($q) {
                        $q->where('is_fraud', true)->orWhere('fraud_penalty_xp', '>', 0);
                    })
                    ->lockForUpdate()
                    ->first();

                if ($submission) {
                    $submission->update([
                        'is_fraud'              => false,
                        'fraud_penalty_xp'      => 0,
                        'resubmit_available_at' => null,
                        'teacher_feedback'      => 'Sanction de fraude levée par le professeur.',
                    ]);
                }
            }

            $penaltyId = $lockedPenalty->id;
            $lockedPenalty->delete();

            return [
                'revoked_penalty_id' => $penaltyId,
                'student_id'         => $lockedStudent->id,
                'refunded_xp'        => $refundXp,
                'academy_xp_points'  => (int) $lockedStudent->academy_xp_points,
                'level_stats'        => $this->levelStats((int) $lockedStudent->academy_xp_points),
            ];
        });
    }

    /**
     * Rescue action: restore a negative XP balance back to 0 (atomic, locked).
     *
     * @return array<string, mixed>
     */
    public function resetNegativeXpBalance(User $student): array
    {
        return DB::transaction(function () use ($student) {
            /** @var User $lockedStudent */
            $lockedStudent = User::query()->whereKey($student->id)->lockForUpdate()->firstOrFail();

            $previousXp = (int) $lockedStudent->academy_xp_points;
            $restoredXp = $previousXp < 0 ? abs($previousXp) : 0;

            if ($previousXp < 0) {
                $lockedStudent->academy_xp_points = 0;
                $lockedStudent->save();
                $lockedStudent->refresh();
            }

            return [
                'student_id'        => $lockedStudent->id,
                'previous_xp'       => $previousXp,
                'restored_xp'       => $restoredXp,
                'academy_xp_points' => (int) $lockedStudent->academy_xp_points,
                'level_stats'       => $this->levelStats((int) $lockedStudent->academy_xp_points),
            ];
        });
    }

    /**
     * Teacher lifts fraud directly from a task submission in Live Session validation history.
     *
     * @return array<string, mixed>
     */
    public function revokeSubmissionFraud(AcademyTaskSubmission $submission, User $teacher): array
    {
        return DB::transaction(function () use ($submission) {
            /** @var AcademyTaskSubmission $locked */
            $locked = AcademyTaskSubmission::query()
                ->whereKey($submission->id)
                ->lockForUpdate()
                ->firstOrFail();

            /** @var User $lockedStudent */
            $lockedStudent = User::query()
                ->whereKey($locked->student_id)
                ->lockForUpdate()
                ->firstOrFail();

            $penalties = AcademyXpPenalty::query()
                ->where('academy_task_submission_id', $locked->id)
                ->lockForUpdate()
                ->get();

            $refundXp = $penalties->isNotEmpty()
                ? (int) $penalties->sum('penalty_xp')
                : (int) ($locked->is_fraud ? $locked->fraud_penalty_xp : 0);

            if ($refundXp > 0) {
                $lockedStudent->academy_xp_points = (int) $lockedStudent->academy_xp_points + $refundXp;
                $lockedStudent->save();
                $lockedStudent->refresh();
            }

            foreach ($penalties as $p) {
                $p->delete();
            }

            $locked->update([
                'is_fraud'              => false,
                'fraud_penalty_xp'      => 0,
                'resubmit_available_at' => null,
                'teacher_feedback'      => 'Sanction de fraude levée par le professeur.',
            ]);

            return [
                'submission'        => $locked->fresh(['task', 'student:id,firstname,lastname,academy_xp_points']),
                'student_id'        => $lockedStudent->id,
                'refunded_xp'       => $refundXp,
                'academy_xp_points' => (int) $lockedStudent->academy_xp_points,
                'level_stats'       => $this->levelStats((int) $lockedStudent->academy_xp_points),
            ];
        });
    }

    /**
     * Live podium of students who solved a session's logic riddle, ordered fastest first.
     *
     * @param  array<int>|null $filterStudentIds
     * @return array<int, array<string, mixed>>
     */
    public function getRiddlePodium(int $sessionId, ?array $filterStudentIds = null): array
    {
        $query = AcademyRiddleAttempt::query()
            ->where('academy_session_id', $sessionId)
            ->where('is_correct', true)
            ->with(['student:id,firstname,lastname,degree_id,group_id,academy_xp_points', 'student.groups:id,name'])
            ->orderBy('solved_at')
            ->orderBy('id');

        if ($filterStudentIds !== null) {
            if (empty($filterStudentIds)) {
                return [];
            }
            $query->whereIn('student_id', $filterStudentIds);
        }

        $seen = [];
        $rows = [];
        $rank = 0;

        foreach ($query->get() as $attempt) {
            if (isset($seen[$attempt->student_id])) {
                continue;
            }
            $seen[$attempt->student_id] = true;
            $rank++;

            $st = $attempt->student;
            $groupName = $st?->groups?->firstWhere('id', $st->group_id)?->name
                ?? $st?->groups?->first()?->name;

            $rows[] = [
                'rank'         => $rank,
                'student_id'   => (int) $attempt->student_id,
                'student_name' => $st ? trim("{$st->firstname} {$st->lastname}") : "Élève #{$attempt->student_id}",
                'group_name'   => $groupName,
                'xp_awarded'   => (int) $attempt->xp_awarded,
                'solved_at'    => optional($attempt->solved_at)->toIso8601String(),
                'solved_time'  => optional($attempt->solved_at)->format('H:i:s'),
            ];
        }

        return $rows;
    }

    /**
     * Flexible answer matcher supporting exact match, accent/case normalization,
     * and punctuation tolerance.
     *
     * @param  array<int, string> $acceptedAnswers
     */
    public function matchesRiddleAnswer(string $submitted, array $acceptedAnswers, bool $caseSensitive = false): bool
    {
        $cleanRaw = trim($submitted, " \t\n\r\0\x0B.!?;,");
        if ($cleanRaw === '') {
            return false;
        }

        $submittedNorm    = NameNormalizer::normalize($cleanRaw);
        $submittedCompact = NameNormalizer::compact($cleanRaw);

        foreach ($acceptedAnswers as $expected) {
            $expRaw = trim((string) $expected, " \t\n\r\0\x0B.!?;,");
            if ($expRaw === '') {
                continue;
            }

            if ($caseSensitive) {
                if ($cleanRaw === $expRaw) {
                    return true;
                }
                continue;
            }

            if (mb_strtolower($cleanRaw, 'UTF-8') === mb_strtolower($expRaw, 'UTF-8')) {
                return true;
            }

            $expNorm = NameNormalizer::normalize($expRaw);
            if ($submittedNorm !== '' && $submittedNorm === $expNorm) {
                return true;
            }

            $expCompact = NameNormalizer::compact($expRaw);
            if ($submittedCompact !== '' && $submittedCompact === $expCompact) {
                return true;
            }
        }

        return false;
    }

    protected function computeRiddleRank(int $sessionId, AcademyRiddleAttempt $attempt): int
    {
        return AcademyRiddleAttempt::query()
            ->where('academy_session_id', $sessionId)
            ->where('is_correct', true)
            ->where(function ($q) use ($attempt) {
                $q->where('solved_at', '<', $attempt->solved_at)
                    ->orWhere(function ($sub) use ($attempt) {
                        $sub->where('solved_at', '=', $attempt->solved_at)
                            ->where('id', '<=', $attempt->id);
                    });
            })
            ->distinct('student_id')
            ->count('student_id');
    }
}
