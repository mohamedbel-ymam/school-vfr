<?php

namespace App\Services\SmartScan;

use App\Support\NameNormalizer;

class StudentFuzzyMatcher
{
    public const HIGH_THRESHOLD   = 0.88;
    public const MEDIUM_THRESHOLD = 0.65;
    public const AMBIGUITY_MARGIN = 0.06;

    /**
     * Match each extracted row's `raw_name` against the class/group roster.
     *
     * @param  array<int, array<string, mixed>> $rows
     * @param  array<int, array{id: int, firstname: string, lastname: string, full_name: string}> $roster
     * @return array<int, array<string, mixed>>
     */
    public function matchRows(array $rows, array $roster): array
    {
        $preparedRoster = array_map(function (array $student) {
            $full = trim((string) ($student['full_name'] ?? NameNormalizer::combine(
                (string) ($student['firstname'] ?? ''),
                (string) ($student['lastname'] ?? '')
            )));

            $first = trim((string) ($student['firstname'] ?? ''));
            $last  = trim((string) ($student['lastname'] ?? ''));

            return [
                'id'        => (int) $student['id'],
                'firstname' => $first,
                'lastname'  => $last,
                'full_name' => $full,
                'norm_fl'   => NameNormalizer::normalize(NameNormalizer::combine($first, $last)),
                'norm_lf'   => NameNormalizer::normalize(NameNormalizer::combine($last, $first)),
                'sorted'    => NameNormalizer::sortedSignature($full),
                'compact_fl'=> NameNormalizer::compact(NameNormalizer::combine($first, $last)),
                'compact_lf'=> NameNormalizer::compact(NameNormalizer::combine($last, $first)),
                'tokens'    => $this->tokens($full),
            ];
        }, $roster);

        $matched = [];
        $assignedCounts = [];

        foreach ($rows as $row) {
            $rawName = trim((string) ($row['raw_name'] ?? ''));
            $result  = $this->matchSingle($rawName, $preparedRoster);

            if ($result['matched_student_id'] !== null) {
                $sid = $result['matched_student_id'];
                $assignedCounts[$sid] = ($assignedCounts[$sid] ?? 0) + 1;
            }

            $matched[] = array_merge($row, [
                'matched_student_id'      => $result['matched_student_id'],
                'matched_student_name'    => $result['matched_student_name'],
                'match_confidence'        => $result['match_confidence'],
                'match_score'             => $result['match_score'],
                'candidates'              => $result['candidates'],
                'duplicate_student_match' => false,
            ]);
        }

        // Flag rows that accidentally resolved to the same student in one sheet
        foreach ($matched as &$row) {
            $sid = $row['matched_student_id'];
            if ($sid !== null && ($assignedCounts[$sid] ?? 0) > 1) {
                $row['duplicate_student_match'] = true;
                if ($row['match_confidence'] === 'high') {
                    $row['match_confidence'] = 'medium';
                }
            }
        }
        unset($row);

        return $matched;
    }

    /**
     * Match a single raw OCR/Vision name against the pre-normalized roster.
     *
     * @param  array<int, array<string, mixed>> $preparedRoster
     * @return array{
     *     matched_student_id: ?int,
     *     matched_student_name: ?string,
     *     match_confidence: string,
     *     match_score: int,
     *     candidates: array<int, array{id: int, full_name: string, score: int}>
     * }
     */
    protected function matchSingle(string $rawName, array $preparedRoster): array
    {
        $cleaned = NameNormalizer::stripLevelSuffix($rawName);
        $norm    = NameNormalizer::normalize($cleaned);

        if ($norm === '' || empty($preparedRoster)) {
            return [
                'matched_student_id'   => null,
                'matched_student_name' => null,
                'match_confidence'     => 'low',
                'match_score'          => 0,
                'candidates'           => [],
            ];
        }

        $inputSorted  = NameNormalizer::sortedSignature($cleaned);
        $inputCompact = NameNormalizer::compact($cleaned);
        $inputTokens  = $this->tokens($cleaned);

        $scored = [];
        foreach ($preparedRoster as $candidate) {
            $score = $this->computeSimilarity($norm, $inputSorted, $inputCompact, $inputTokens, $candidate);
            $scored[] = [
                'id'        => $candidate['id'],
                'full_name' => $candidate['full_name'],
                'score'     => $score,
            ];
        }

        usort($scored, fn (array $a, array $b) => $b['score'] <=> $a['score']);

        $best   = $scored[0];
        $second = $scored[1] ?? null;

        $bestScore   = $best['score'];
        $secondScore = $second ? $second['score'] : 0.0;
        $margin      = $bestScore - $secondScore;

        $confidence = 'low';
        $matchedId  = null;
        $matchedName = null;

        if ($bestScore >= self::HIGH_THRESHOLD && ($margin >= self::AMBIGUITY_MARGIN || ($bestScore >= 0.99 && $secondScore < 0.99))) {
            $confidence  = 'high';
            $matchedId   = $best['id'];
            $matchedName = $best['full_name'];
        } elseif ($bestScore >= self::MEDIUM_THRESHOLD) {
            $confidence  = 'medium';
            $matchedId   = $best['id'];
            $matchedName = $best['full_name'];
        }

        $topCandidates = array_map(
            fn (array $c) => [
                'id'        => $c['id'],
                'full_name' => $c['full_name'],
                'score'     => (int) round($c['score'] * 100),
            ],
            array_slice(
                array_values(array_filter($scored, fn (array $c) => $c['score'] >= 0.35)),
                0,
                3
            )
        );

        return [
            'matched_student_id'   => $matchedId,
            'matched_student_name' => $matchedName,
            'match_confidence'     => $confidence,
            'match_score'          => (int) round($bestScore * 100),
            'candidates'           => $topCandidates,
        ];
    }

    /**
     * Compute a combined similarity score between 0.0 and 1.0 robust to accents,
     * word-order inversion (Nom Prénom vs Prénom Nom), compound-name splits, and OCR typos.
     *
     * @param  array<int, string>   $inputTokens
     * @param  array<string, mixed> $candidate
     */
    protected function computeSimilarity(
        string $inputNorm,
        string $inputSorted,
        string $inputCompact,
        array $inputTokens,
        array $candidate
    ): float {
        // 1. Exact normalized match in either order, sorted tokens, or compact Moroccan compound spacing
        if (
            $inputNorm === $candidate['norm_fl']
            || $inputNorm === $candidate['norm_lf']
            || ($inputSorted !== '' && $inputSorted === $candidate['sorted'])
            || ($inputCompact !== '' && ($inputCompact === $candidate['compact_fl'] || $inputCompact === $candidate['compact_lf']))
        ) {
            return 1.0;
        }

        // 2. String-level Levenshtein similarity across both name orders & compact forms
        $stringScores = [
            $this->levenshteinRatio($inputNorm, $candidate['norm_fl']),
            $this->levenshteinRatio($inputNorm, $candidate['norm_lf']),
            $this->levenshteinRatio($inputSorted, $candidate['sorted']),
            $this->levenshteinRatio($inputCompact, $candidate['compact_fl']),
            $this->levenshteinRatio($inputCompact, $candidate['compact_lf']),
        ];
        $bestStringScore = max($stringScores);

        // 3. Bidirectional token-level fuzzy match (robust when a middle name is omitted or one word has typos)
        $tokenScore = $this->tokenSetSimilarity($inputTokens, $candidate['tokens']);

        // 4. Weighted blend favoring the strongest signal without letting short partial hits score too high
        $blended = max(
            $bestStringScore,
            ($bestStringScore * 0.45) + ($tokenScore * 0.55)
        );

        return max(0.0, min(1.0, $blended));
    }

    protected function levenshteinRatio(string $a, string $b): float
    {
        if ($a === '' || $b === '') {
            return 0.0;
        }
        if ($a === $b) {
            return 1.0;
        }

        // PHP levenshtein supports up to 255 bytes
        $aSub = substr($a, 0, 255);
        $bSub = substr($b, 0, 255);
        $maxLen = max(strlen($aSub), strlen($bSub));
        if ($maxLen === 0) {
            return 0.0;
        }

        $dist = levenshtein($aSub, $bSub);
        return max(0.0, 1.0 - ($dist / $maxLen));
    }

    /**
     * @param  array<int, string> $tokensA
     * @param  array<int, string> $tokensB
     */
    protected function tokenSetSimilarity(array $tokensA, array $tokensB): float
    {
        if (empty($tokensA) || empty($tokensB)) {
            return 0.0;
        }

        $scoreDirection = function (array $source, array $target): float {
            $sum = 0.0;
            foreach ($source as $t) {
                $best = 0.0;
                foreach ($target as $u) {
                    $sim = $this->levenshteinRatio($t, $u);
                    if ($sim > $best) {
                        $best = $sim;
                    }
                }
                $sum += $best;
            }
            return $sum / count($source);
        };

        $forward  = $scoreDirection($tokensA, $tokensB);
        $backward = $scoreDirection($tokensB, $tokensA);

        return ($forward + $backward) / 2.0;
    }

    /**
     * @return array<int, string>
     */
    protected function tokens(string $value): array
    {
        $norm = NameNormalizer::normalize($value);
        if ($norm === '') {
            return [];
        }
        return array_values(array_filter(explode(' ', $norm), fn (string $t) => $t !== ''));
    }
}
