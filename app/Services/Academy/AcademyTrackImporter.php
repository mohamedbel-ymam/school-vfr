<?php

namespace App\Services\Academy;

use App\Models\AcademySession;
use App\Models\AcademySessionTask;
use App\Models\AcademyTrack;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use InvalidArgumentException;

/**
 * Idempotent importer for Academy tracks JSON files (HTML/CSS, Python, etc.).
 * Re-running an import updates existing tracks/sessions/tasks by slug & order_index
 * WITHOUT deleting student access rules, submissions, or custom teacher-added Boss tasks.
 */
class AcademyTrackImporter
{
    /**
     * Import one track or an array of tracks from a JSON file path.
     *
     * @return array{tracks: int, sessions: int, tasks: int}
     */
    public function importFile(string $filePath): array
    {
        if (!is_file($filePath)) {
            throw new InvalidArgumentException("Fichier JSON introuvable : {$filePath}");
        }

        $raw = file_get_contents($filePath);
        if ($raw === false || trim($raw) === '') {
            throw new InvalidArgumentException("Le fichier JSON est vide ou illisible : {$filePath}");
        }

        $decoded = json_decode($raw, true);
        if (!is_array($decoded)) {
            throw new InvalidArgumentException("JSON invalide dans {$filePath} : " . json_last_error_msg());
        }

        // Support either a single track object or { "tracks": [...] } or a top-level list of tracks
        $trackList = [];
        if (isset($decoded['tracks']) && is_array($decoded['tracks'])) {
            $trackList = $decoded['tracks'];
        } elseif (array_is_list($decoded)) {
            $trackList = $decoded;
        } else {
            $trackList = [$decoded];
        }

        $stats = ['tracks' => 0, 'sessions' => 0, 'tasks' => 0];

        DB::transaction(function () use ($trackList, &$stats) {
            foreach ($trackList as $idx => $trackData) {
                if (!is_array($trackData) || empty($trackData['title'])) {
                    continue;
                }

                $res = $this->importTrackArray($trackData, $idx + 1);
                $stats['tracks']++;
                $stats['sessions'] += $res['sessions'];
                $stats['tasks']    += $res['tasks'];
            }
        });

        return $stats;
    }

    /**
     * @param  array<string, mixed> $trackData
     * @return array{track: AcademyTrack, sessions: int, tasks: int}
     */
    public function importTrackArray(array $trackData, int $fallbackOrder = 1): array
    {
        $title = trim((string) $trackData['title']);
        $slug  = trim((string) ($trackData['slug'] ?? '')) ?: Str::slug($title);

        $language = (string) ($trackData['language'] ?? $this->inferLanguage($title . ' ' . $slug));

        $track = AcademyTrack::updateOrCreate(
            ['slug' => $slug],
            [
                'title'       => $title,
                'description' => isset($trackData['description']) ? trim((string) $trackData['description']) : null,
                'language'    => $language,
                'icon'        => $trackData['icon'] ?? null,
                'color'       => $trackData['color'] ?? ($language === 'html_css' ? 'sky' : 'indigo'),
                'order_index' => (int) ($trackData['order_index'] ?? $fallbackOrder),
                'is_active'   => $trackData['is_active'] ?? true,
            ]
        );

        $sessionsCount = 0;
        $tasksCount    = 0;

        $sessions = is_array($trackData['sessions'] ?? null) ? $trackData['sessions'] : [];
        foreach ($sessions as $sIdx => $sData) {
            if (!is_array($sData) || empty($sData['title'])) {
                continue;
            }

            $orderIndex  = (int) ($sData['order_index'] ?? ($sIdx + 1));
            $sessionTitle = trim((string) $sData['title']);
            $sessionSlug = trim((string) ($sData['slug'] ?? ''))
                ?: Str::slug("s{$orderIndex}-{$sessionTitle}");

            $logicRiddle  = $this->normalizeRiddle($sData['logic_riddle'] ?? null);
            $teacherGuide = $this->normalizeTeacherGuide($sData['teacher_guide'] ?? null);
            $studentMemo  = isset($sData['student_memo']) ? (string) $sData['student_memo'] : null;

            $session = AcademySession::updateOrCreate(
                [
                    'track_id' => $track->id,
                    'slug'     => $sessionSlug,
                ],
                [
                    'title'            => $sessionTitle,
                    'order_index'      => $orderIndex,
                    'duration_minutes' => (int) ($sData['duration_minutes'] ?? 90),
                    'logic_riddle'     => $logicRiddle,
                    'teacher_guide'    => $teacherGuide,
                    'student_memo'     => $studentMemo,
                    'is_published'     => $sData['is_published'] ?? true,
                ]
            );
            $sessionsCount++;

            $tasks = is_array($sData['tasks'] ?? null) ? $sData['tasks'] : [];
            foreach ($tasks as $tIdx => $tData) {
                if (!is_array($tData) || empty($tData['title'])) {
                    continue;
                }

                $tier = strtolower(trim((string) ($tData['tier'] ?? AcademySessionTask::TIER_ESSENTIEL)));
                if (!in_array($tier, AcademySessionTask::TIERS, true)) {
                    $tier = AcademySessionTask::TIER_ESSENTIEL;
                }

                $taskOrder = (int) ($tData['order_index'] ?? ($tIdx + 1));
                $taskTitle = trim((string) $tData['title']);

                AcademySessionTask::updateOrCreate(
                    [
                        'academy_session_id' => $session->id,
                        'order_index'        => $taskOrder,
                        'title'              => $taskTitle,
                    ],
                    [
                        'description'  => trim((string) ($tData['description'] ?? '')),
                        'tier'         => $tier,
                        'xp_reward'    => max(5, (int) ($tData['xp_reward'] ?? 50)),
                        'starter_hint' => isset($tData['starter_hint']) ? trim((string) $tData['starter_hint']) : null,
                        'is_active'    => $tData['is_active'] ?? true,
                    ]
                );
                $tasksCount++;
            }
        }

        return [
            'track'    => $track,
            'sessions' => $sessionsCount,
            'tasks'    => $tasksCount,
        ];
    }

    /**
     * Normalize logic_riddle keeping full support for both (`question` / `prompt`, `hint` / `hints[]`, `explanation`).
     */
    protected function normalizeRiddle(mixed $raw): ?array
    {
        if (!is_array($raw)) {
            return null;
        }

        $question = trim((string) ($raw['question'] ?? $raw['prompt'] ?? ''));
        if ($question === '') {
            return null;
        }

        $hints = [];
        if (is_array($raw['hints'] ?? null)) {
            foreach ($raw['hints'] as $h) {
                $h = trim((string) $h);
                if ($h !== '') {
                    $hints[] = $h;
                }
            }
        } elseif (!empty($raw['hint'])) {
            $hints[] = trim((string) $raw['hint']);
        }

        $answers = array_values(array_filter(array_map(
            fn ($a) => trim((string) $a),
            is_array($raw['accepted_answers'] ?? null) ? $raw['accepted_answers'] : []
        )));

        return [
            'title'            => trim((string) ($raw['title'] ?? 'Énigme logique du jour')),
            'question'         => $question,
            'prompt'           => $question,
            'hint'             => $hints[0] ?? null,
            'hints'            => $hints,
            'accepted_answers' => $answers,
            'explanation'      => isset($raw['explanation']) ? trim((string) $raw['explanation']) : null,
            'case_sensitive'   => (bool) ($raw['case_sensitive'] ?? false),
            'xp_reward'        => max(5, (int) ($raw['xp_reward'] ?? 30)),
            'duration_seconds' => max(60, (int) ($raw['duration_seconds'] ?? 300)),
        ];
    }

    /**
     * Normalize teacher_guide supporting structured steps, live_demo_code, common_pitfalls, and markdown.
     */
    protected function normalizeTeacherGuide(mixed $raw): ?array
    {
        if (!is_array($raw)) {
            return null;
        }

        $steps = is_array($raw['steps'] ?? null) ? array_values($raw['steps']) : [];
        $liveCode = (string) ($raw['live_demo_code'] ?? $raw['live_code_example'] ?? '');
        $pitfalls = is_array($raw['common_pitfalls'] ?? null) ? array_values($raw['common_pitfalls']) : [];
        $markdown = trim((string) ($raw['markdown'] ?? ''));

        if ($markdown === '' && !empty($steps)) {
            $lines = [];
            foreach ($steps as $st) {
                $t = trim((string) ($st['time'] ?? $st['minute'] ?? ''));
                $p = trim((string) ($st['phase'] ?? $st['title'] ?? ''));
                $n = trim((string) ($st['notes'] ?? ''));
                $lines[] = trim("**{$t} — {$p}** : {$n}");
            }
            $markdown = implode("\n", $lines);
        }

        if ($markdown === '' && $liveCode === '' && empty($steps) && empty($pitfalls)) {
            return null;
        }

        return [
            'duration_minutes'  => (int) ($raw['duration_minutes'] ?? 15),
            'steps'             => $steps,
            'markdown'          => $markdown,
            'live_demo_code'    => $liveCode,
            'live_code_example' => $liveCode,
            'common_pitfalls'   => $pitfalls,
        ];
    }

    protected function inferLanguage(string $text): string
    {
        $lower = mb_strtolower($text, 'UTF-8');
        if (str_contains($lower, 'html') || str_contains($lower, 'css') || str_contains($lower, 'web')) {
            return 'html_css';
        }
        if (str_contains($lower, 'python')) {
            return 'python';
        }
        if (str_contains($lower, 'javascript') || str_contains($lower, 'js')) {
            return 'javascript';
        }
        return 'general';
    }
}
