<?php

namespace App\Services\Academy;

use App\Models\AcademyRiddleAttempt;
use App\Models\AcademySession;
use App\Models\AcademySessionTask;
use App\Models\AcademyTaskSubmission;
use App\Models\User;
use App\Support\NameNormalizer;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AcademyGamificationService
{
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
     * Compute gamified level & progress bar stats from a student's total XP.
     *
     * @return array{xp_points: int, level: int, level_title: string, current_level_xp: int, next_level_xp: ?int, progress_percent: int}
     */
    public function levelStats(int $xp): array
    {
        $xp = max(0, $xp);
        $currentLevel = 1;
        $currentData  = self::LEVELS[1];
        $nextXp       = self::LEVELS[2]['xp'];

        $keys = array_keys(self::LEVELS);
        foreach ($keys as $idx => $lvl) {
            if ($xp >= self::LEVELS[$lvl]['xp']) {
                $currentLevel = $lvl;
                $currentData  = self::LEVELS[$lvl];
                $nextKey      = $keys[$idx + 1] ?? null;
                $nextXp       = $nextKey !== null ? self::LEVELS[$nextKey]['xp'] : null;
            }
        }

        if ($nextXp === null) {
            $progress = 100;
        } else {
            $span = max(1, $nextXp - $currentData['xp']);
            $progress = (int) min(100, max(0, round((($xp - $currentData['xp']) / $span) * 100)));
        }

        return [
            'xp_points'        => $xp,
            'level'            => $currentLevel,
            'level_title'      => $currentData['title'],
            'current_level_xp' => $currentData['xp'],
            'next_level_xp'    => $nextXp,
            'progress_percent' => $progress,
        ];
    }

    /**
     * Evaluate a student's logic riddle answer and immediately award XP on first correct solve.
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
                    'is_correct'     => true,
                    'already_solved' => true,
                    'xp_awarded'     => 0,
                    'rank'           => $rank,
                    'explanation'    => $riddle['explanation'] ?? null,
                    'level_stats'    => $this->levelStats((int) $lockedStudent->academy_xp_points),
                ];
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

            return [
                'is_correct'     => $isCorrect,
                'already_solved' => false,
                'xp_awarded'     => $awarded,
                'rank'           => $rank,
                'explanation'    => $isCorrect ? ($riddle['explanation'] ?? null) : null,
                'level_stats'    => $this->levelStats((int) $lockedStudent->academy_xp_points),
            ];
        });
    }

    /**
     * Student submits a practical task for teacher 1-click validation.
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

            $cleanText = $submissionText !== null && trim($submissionText) !== ''
                ? trim($submissionText)
                : ($existing?->submission_text ?? null);

            if ($existing) {
                $existing->update([
                    'status'          => AcademyTaskSubmission::STATUS_PENDING_REVIEW,
                    'submission_text' => $cleanText,
                    'submitted_at'    => now(),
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
     * - `reject` (`needs_revision`): sends back to student with teacher comment.
     *
     * @return array<string, mixed>
     */
    public function reviewTaskSubmission(
        AcademyTaskSubmission $submission,
        User $teacher,
        string $decision,
        ?string $feedback = null
    ): array {
        return DB::transaction(function () use ($submission, $teacher, $decision, $feedback) {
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

            if ($decision === 'validate') {
                $taskXp = max(5, (int) ($locked->task?->xp_reward ?? 20));
                if ((int) $locked->xp_awarded === 0) {
                    $xpDelta = $taskXp;
                    $student->increment('academy_xp_points', $xpDelta);
                    $student->refresh();
                }

                $locked->update([
                    'status'           => AcademyTaskSubmission::STATUS_VALIDATED,
                    'teacher_feedback' => $feedback !== null && trim($feedback) !== '' ? trim($feedback) : $locked->teacher_feedback,
                    'xp_awarded'       => (int) $locked->xp_awarded > 0 ? (int) $locked->xp_awarded : $taskXp,
                    'reviewed_by'      => $teacher->id,
                    'reviewed_at'      => now(),
                ]);
            } else {
                $locked->update([
                    'status'           => AcademyTaskSubmission::STATUS_NEEDS_REVISION,
                    'teacher_feedback' => $feedback !== null ? trim($feedback) : null,
                    'reviewed_by'      => $teacher->id,
                    'reviewed_at'      => now(),
                ]);
            }

            return [
                'submission'  => $locked->fresh(['task', 'student:id,firstname,lastname,academy_xp_points']),
                'xp_delta'    => $xpDelta,
                'student_xp'  => (int) $student->academy_xp_points,
                'level_stats' => $this->levelStats((int) $student->academy_xp_points),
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

        // Deduplicate by student_id keeping earliest solve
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
     * and punctuation tolerance (e.g. "l'autre" == "l autre", "2ème" == "2eme").
     *
     * @param  array<int, string> $acceptedAnswers
     */
    public function matchesRiddleAnswer(string $submitted, array $acceptedAnswers, bool $caseSensitive = false): bool
    {
        $cleanRaw = trim($submitted, " \t\n\r\0\x0B.!?;,");
        if ($cleanRaw === '') {
            return false;
        }

        $submittedNorm = NameNormalizer::normalize($cleanRaw);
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
