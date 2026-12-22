<?php

namespace App\Services\Academy;

use App\Models\AcademyRiddleAttempt;
use App\Models\AcademyTaskSubmission;
use App\Models\AcademyXpPenalty;
use App\Models\Degree;
use App\Models\Group;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class AcademyLeaderboardService
{
    public function __construct(
        protected AcademyAccessService $accessService,
        protected AcademyGamificationService $gamification
    ) {}

    /**
     * Build complete Academy rankings for approved Informatique students:
     * 1. Group ranking (classement total par groupe + membres classés)
     * 2. Class/Degree ranking (classement total par classe + membres classés)
     * 3. Global & filtered student ranking (tous les étudiants)
     *
     * Uses 3 grouped aggregate queries (zero N+1).
     *
     * @return array<string, mixed>
     */
    public function build(?int $degreeId = null, ?int $groupId = null): array
    {
        $allEligible = $this->accessService->eligibleStudentsQuery()
            ->with([
                'degree:id,name,slug',
                'groups:id,name,degree_id,max_capacity',
            ])
            ->get([
                'id',
                'firstname',
                'lastname',
                'email',
                'degree_id',
                'group_id',
                'academy_xp_points',
                'academy_restricted',
            ]);

        $studentIds = $allEligible->pluck('id')->all();

        $validatedQuestsByStudent = empty($studentIds)
            ? []
            : AcademyTaskSubmission::query()
                ->select('student_id', DB::raw('COUNT(*) as cnt'))
                ->whereIn('student_id', $studentIds)
                ->where('status', AcademyTaskSubmission::STATUS_VALIDATED)
                ->groupBy('student_id')
                ->pluck('cnt', 'student_id')
                ->map(fn ($v) => (int) $v)
                ->all();

        $solvedRiddlesByStudent = empty($studentIds)
            ? []
            : AcademyRiddleAttempt::query()
                ->select('student_id', DB::raw('COUNT(DISTINCT academy_session_id) as cnt'))
                ->whereIn('student_id', $studentIds)
                ->where('is_correct', true)
                ->groupBy('student_id')
                ->pluck('cnt', 'student_id')
                ->map(fn ($v) => (int) $v)
                ->all();

        $penaltiesByStudent = empty($studentIds)
            ? []
            : AcademyXpPenalty::query()
                ->select(
                    'student_id',
                    DB::raw('COUNT(*) as fraud_count'),
                    DB::raw('SUM(penalty_xp) as total_penalty_xp')
                )
                ->whereIn('student_id', $studentIds)
                ->groupBy('student_id')
                ->get()
                ->keyBy('student_id')
                ->map(fn ($row) => [
                    'fraud_count'      => (int) $row->fraud_count,
                    'total_penalty_xp' => (int) $row->total_penalty_xp,
                ])
                ->all();

        $allGroupsMap = Group::query()
            ->with('degree:id,name,slug')
            ->get(['id', 'degree_id', 'name', 'slug', 'max_capacity'])
            ->keyBy('id');

        $allDegreesMap = Degree::query()
            ->orderBy('name')
            ->get(['id', 'name', 'slug'])
            ->keyBy('id');

        // Build normalized student rows
        $rows = $allEligible->map(function (User $st) use (
            $validatedQuestsByStudent,
            $solvedRiddlesByStudent,
            $penaltiesByStudent,
            $allGroupsMap
        ) {
            $xp         = (int) ($st->academy_xp_points ?? 0);
            $levelStats = $this->gamification->levelStats($xp);

            $groupIds = collect([$st->group_id])
                ->merge($st->groups->pluck('id'))
                ->filter()
                ->map(fn ($id) => (int) $id)
                ->unique()
                ->values()
                ->all();

            $primaryGroup = $st->groups->firstWhere('id', $st->group_id)
                ?? $st->groups->first()
                ?? ($st->group_id ? $allGroupsMap->get($st->group_id) : null);

            $penalty = $penaltiesByStudent[$st->id] ?? ['fraud_count' => 0, 'total_penalty_xp' => 0];

            return [
                'id'                 => (int) $st->id,
                'firstname'          => $st->firstname,
                'lastname'           => $st->lastname,
                'full_name'          => trim("{$st->lastname} {$st->firstname}") ?: $st->email,
                'email'              => $st->email,
                'degree_id'          => $st->degree_id ? (int) $st->degree_id : null,
                'degree_name'        => $st->degree?->name ?? 'Sans niveau',
                'group_id'           => $primaryGroup ? (int) $primaryGroup->id : ($st->group_id ? (int) $st->group_id : null),
                'group_name'         => $primaryGroup?->name ?? 'Sans groupe',
                'group_ids'          => $groupIds,
                'academy_xp_points'  => $xp,
                'is_negative'        => $xp < 0,
                'level'              => $levelStats['level'],
                'level_title'        => $levelStats['level_title'],
                'validated_quests'   => $validatedQuestsByStudent[$st->id] ?? 0,
                'solved_riddles'     => $solvedRiddlesByStudent[$st->id] ?? 0,
                'fraud_count'        => $penalty['fraud_count'],
                'total_penalty_xp'   => $penalty['total_penalty_xp'],
                'academy_restricted' => (bool) ($st->academy_restricted ?? false),
            ];
        })->values()->all();

        // Deterministic sort: XP DESC -> validated quests DESC -> solved riddles DESC -> full_name ASC
        $sortStudents = static function (array &$list): void {
            usort($list, static function (array $a, array $b): int {
                return [$b['academy_xp_points'], $b['validated_quests'], $b['solved_riddles'], mb_strtolower($a['full_name'])]
                    <=> [$a['academy_xp_points'], $a['validated_quests'], $a['solved_riddles'], mb_strtolower($b['full_name'])];
            });
        };

        $sortStudents($rows);

        // Assign global_rank to every student
        foreach ($rows as $idx => &$row) {
            $row['global_rank'] = $idx + 1;
        }
        unset($row);

        // 1. Groups Ranking (every group that has at least 1 eligible Informatique student)
        $groupBuckets = [];
        foreach ($rows as $row) {
            $gIds = !empty($row['group_ids']) ? $row['group_ids'] : [];
            foreach ($gIds as $gid) {
                if (!$allGroupsMap->has($gid)) {
                    continue;
                }
                if (!isset($groupBuckets[$gid])) {
                    $gModel = $allGroupsMap->get($gid);
                    $groupBuckets[$gid] = [
                        'id'               => (int) $gModel->id,
                        'name'             => $gModel->name,
                        'degree_id'        => $gModel->degree_id ? (int) $gModel->degree_id : null,
                        'degree_name'      => $gModel->degree?->name ?? 'Sans niveau',
                        'max_capacity'     => (int) ($gModel->max_capacity ?: 12),
                        'students'         => [],
                    ];
                }
                $groupBuckets[$gid]['students'][] = $row;
            }
        }

        $groupsRanking = [];
        foreach ($groupBuckets as $bucket) {
            $members = $bucket['students'];
            $sortStudents($members);
            foreach ($members as $i => &$m) {
                $m['group_rank'] = $i + 1;
            }
            unset($m);

            $count     = count($members);
            $totalXp   = array_sum(array_column($members, 'academy_xp_points'));
            $avgXp     = $count > 0 ? round($totalXp / $count, 1) : 0;
            $quests    = array_sum(array_column($members, 'validated_quests'));
            $riddles   = array_sum(array_column($members, 'solved_riddles'));
            $frauds    = array_sum(array_column($members, 'fraud_count'));
            $topMember = $members[0] ?? null;

            $groupsRanking[] = [
                'id'               => $bucket['id'],
                'name'             => $bucket['name'],
                'degree_id'        => $bucket['degree_id'],
                'degree_name'      => $bucket['degree_name'],
                'max_capacity'     => $bucket['max_capacity'],
                'students_count'   => $count,
                'total_xp'         => (int) $totalXp,
                'average_xp'       => $avgXp,
                'validated_quests' => (int) $quests,
                'solved_riddles'   => (int) $riddles,
                'fraud_count'      => (int) $frauds,
                'top_student'      => $topMember ? [
                    'id'                => $topMember['id'],
                    'full_name'         => $topMember['full_name'],
                    'academy_xp_points' => $topMember['academy_xp_points'],
                ] : null,
                'students'         => $members,
            ];
        }

        usort($groupsRanking, static function (array $a, array $b): int {
            return [$b['total_xp'], $b['average_xp'], $b['validated_quests'], mb_strtolower($a['name'])]
                <=> [$a['total_xp'], $a['average_xp'], $a['validated_quests'], mb_strtolower($b['name'])];
        });
        foreach ($groupsRanking as $idx => &$gRow) {
            $gRow['rank'] = $idx + 1;
        }
        unset($gRow);

        // 2. Classes / Degrees Ranking (every degree that has at least 1 eligible Informatique student)
        $degreeBuckets = [];
        foreach ($rows as $row) {
            $did = $row['degree_id'];
            if (!$did || !$allDegreesMap->has($did)) {
                continue;
            }
            if (!isset($degreeBuckets[$did])) {
                $dModel = $allDegreesMap->get($did);
                $degreeBuckets[$did] = [
                    'id'       => (int) $dModel->id,
                    'name'     => $dModel->name,
                    'slug'     => $dModel->slug,
                    'students' => [],
                    'g_ids'    => [],
                ];
            }
            $degreeBuckets[$did]['students'][] = $row;
            foreach ($row['group_ids'] as $gid) {
                $degreeBuckets[$did]['g_ids'][$gid] = true;
            }
        }

        $degreesRanking = [];
        foreach ($degreeBuckets as $bucket) {
            $members = $bucket['students'];
            $sortStudents($members);
            foreach ($members as $i => &$m) {
                $m['degree_rank'] = $i + 1;
            }
            unset($m);

            $count     = count($members);
            $totalXp   = array_sum(array_column($members, 'academy_xp_points'));
            $avgXp     = $count > 0 ? round($totalXp / $count, 1) : 0;
            $quests    = array_sum(array_column($members, 'validated_quests'));
            $riddles   = array_sum(array_column($members, 'solved_riddles'));
            $frauds    = array_sum(array_column($members, 'fraud_count'));
            $topMember = $members[0] ?? null;

            $degreesRanking[] = [
                'id'               => $bucket['id'],
                'name'             => $bucket['name'],
                'slug'             => $bucket['slug'],
                'students_count'   => $count,
                'groups_count'     => count($bucket['g_ids']),
                'total_xp'         => (int) $totalXp,
                'average_xp'       => $avgXp,
                'validated_quests' => (int) $quests,
                'solved_riddles'   => (int) $riddles,
                'fraud_count'      => (int) $frauds,
                'top_student'      => $topMember ? [
                    'id'                => $topMember['id'],
                    'full_name'         => $topMember['full_name'],
                    'academy_xp_points' => $topMember['academy_xp_points'],
                ] : null,
                'students'         => $members,
            ];
        }

        usort($degreesRanking, static function (array $a, array $b): int {
            return [$b['total_xp'], $b['average_xp'], $b['validated_quests'], mb_strtolower($a['name'])]
                <=> [$a['total_xp'], $a['average_xp'], $a['validated_quests'], mb_strtolower($b['name'])];
        });
        foreach ($degreesRanking as $idx => &$dRow) {
            $dRow['rank'] = $idx + 1;
        }
        unset($dRow);

        // 3. Filtered Student Leaderboard (by optional degree_id / group_id)
        $filteredStudents = array_values(array_filter($rows, static function (array $r) use ($degreeId, $groupId): bool {
            if ($degreeId !== null && $degreeId > 0 && $r['degree_id'] !== $degreeId) {
                return false;
            }
            if ($groupId !== null && $groupId > 0 && !in_array($groupId, $r['group_ids'], true)) {
                return false;
            }
            return true;
        }));

        foreach ($filteredStudents as $idx => &$stRow) {
            $stRow['rank'] = $idx + 1;
        }
        unset($stRow);

        // Optionally filter groupsRanking when degreeId is selected (preserve global_group_rank)
        $scopedGroupsRanking = $groupsRanking;
        if ($degreeId !== null && $degreeId > 0) {
            $scopedGroupsRanking = array_values(array_filter(
                $groupsRanking,
                static fn (array $g) => $g['degree_id'] === $degreeId
            ));
            foreach ($scopedGroupsRanking as $idx => &$g) {
                $g['rank'] = $idx + 1;
            }
            unset($g);
        }

        $totalStudents = count($rows);
        $totalXpAll    = array_sum(array_column($rows, 'academy_xp_points'));

        return [
            'summary' => [
                'total_students'         => $totalStudents,
                'total_groups'           => count($groupsRanking),
                'total_degrees'          => count($degreesRanking),
                'total_xp'               => (int) $totalXpAll,
                'average_xp'             => $totalStudents > 0 ? round($totalXpAll / $totalStudents, 1) : 0,
                'total_validated_quests' => (int) array_sum(array_column($rows, 'validated_quests')),
                'total_solved_riddles'   => (int) array_sum(array_column($rows, 'solved_riddles')),
                'total_frauds'           => (int) array_sum(array_column($rows, 'fraud_count')),
                'top_student'            => $rows[0] ?? null,
            ],
            'groups_ranking'  => $scopedGroupsRanking,
            'degrees_ranking' => $degreesRanking,
            'students'        => $filteredStudents,
            'filters'         => [
                'degree_id' => $degreeId ?: null,
                'group_id'  => $groupId ?: null,
                'degrees'   => array_map(static fn (array $d) => [
                    'id'             => $d['id'],
                    'name'           => $d['name'],
                    'students_count' => $d['students_count'],
                ], $degreesRanking),
                'groups'    => array_map(static fn (array $g) => [
                    'id'             => $g['id'],
                    'name'           => $g['name'],
                    'degree_id'      => $g['degree_id'],
                    'degree_name'    => $g['degree_name'],
                    'students_count' => $g['students_count'],
                ], $groupsRanking),
            ],
        ];
    }
}
