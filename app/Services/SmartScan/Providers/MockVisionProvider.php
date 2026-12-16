<?php

namespace App\Services\SmartScan\Providers;

use App\Services\SmartScan\Contracts\VisionProviderInterface;

/**
 * Deterministic Vision provider for local development, demoing the validation UI,
 * and automated PHPUnit testing without external API calls.
 */
class MockVisionProvider implements VisionProviderInterface
{
    public function name(): string
    {
        return 'mock';
    }

    public function extract(
        string $binaryContent,
        string $mimeType,
        string $prompt,
        array $jsonSchema,
        array $options = []
    ): array {
        $type     = (string) ($options['document_type'] ?? 'grades');
        $roster   = is_array($options['roster'] ?? null) ? $options['roster'] : [];
        $sessions = is_array($options['sessions'] ?? null) ? $options['sessions'] : [];

        // Build 3 realistic sample names from the class roster when available:
        // 1) exact match, 2) slight handwriting OCR typo (medium confidence), 3) unknown name (low confidence)
        $firstStudent  = $roster[0]['full_name'] ?? 'El Amrani Youssef';
        $secondStudent = isset($roster[1]['full_name'])
            ? $this->introduceHandwritingTypo((string) $roster[1]['full_name'])
            : 'Bennani Salma';
        $unknownStudent = 'Eleve Illisible (Rature)';

        return match ($type) {
            'absences' => $this->mockAbsences($firstStudent, $secondStudent, $unknownStudent, $sessions),
            'evaluations' => $this->mockEvaluations($firstStudent, $secondStudent, $unknownStudent),
            default => $this->mockGrades($firstStudent, $secondStudent, $unknownStudent, $options),
        };
    }

    protected function mockAbsences(string $s1, string $s2, string $s3, array $sessions): array
    {
        $columns = [];
        if (!empty($sessions)) {
            foreach (array_slice($sessions, 0, 4) as $idx => $session) {
                $columns[] = [
                    'column_index' => $idx,
                    'label'        => trim(($session['date'] ?? '') . ' ' . ($session['start_time'] ?? '') . ' ' . ($session['subject_name'] ?? '')),
                    'date'         => $session['date'] ?? null,
                    'slot'         => $session['start_time'] ?? null,
                ];
            }
        } else {
            $columns = [
                ['column_index' => 0, 'label' => 'Lundi 08:30', 'date' => null, 'slot' => '08:30'],
                ['column_index' => 1, 'label' => 'Mardi 10:30', 'date' => null, 'slot' => '10:30'],
                ['column_index' => 2, 'label' => 'Jeudi 14:30', 'date' => null, 'slot' => '14:30'],
            ];
        }

        $makeCells = function (array $statuses) use ($columns): array {
            $cells = [];
            foreach ($columns as $i => $col) {
                $st = $statuses[$i] ?? ['mark' => 'P', 'status' => 'present', 'uncertain' => false];
                $cells[] = [
                    'column_index' => $col['column_index'],
                    'column_label' => $col['label'],
                    'raw_mark'     => $st['mark'],
                    'status'       => $st['status'],
                    'uncertain'    => $st['uncertain'],
                    'note'         => $st['note'] ?? null,
                ];
            }
            return $cells;
        };

        return [
            'document_meta' => [
                'detected_class' => 'Classe détectée (mode démo)',
                'detected_week'  => null,
                'notes'          => 'Résultat généré par le driver MockVisionProvider (activez SMART_SCAN_DRIVER=gemini pour l\'analyse réelle).',
            ],
            'columns' => $columns,
            'rows'    => [
                [
                    'row_index'  => 1,
                    'raw_name'   => $s1,
                    'uncertain'  => false,
                    'entries'    => $makeCells([
                        ['mark' => 'P', 'status' => 'present', 'uncertain' => false],
                        ['mark' => 'A', 'status' => 'absent', 'uncertain' => false],
                        ['mark' => 'P', 'status' => 'present', 'uncertain' => false],
                    ]),
                ],
                [
                    'row_index'  => 2,
                    'raw_name'   => $s2,
                    'uncertain'  => true,
                    'entries'    => $makeCells([
                        ['mark' => 'R', 'status' => 'retard', 'uncertain' => false],
                        ['mark' => 'A?', 'status' => 'absent', 'uncertain' => true, 'note' => 'Case raturée'],
                        ['mark' => 'J', 'status' => 'absence_justifiee', 'uncertain' => false],
                    ]),
                ],
                [
                    'row_index'  => 3,
                    'raw_name'   => $s3,
                    'uncertain'  => true,
                    'entries'    => $makeCells([
                        ['mark' => 'A', 'status' => 'absent', 'uncertain' => true, 'note' => 'Nom manuscrit peu lisible'],
                        ['mark' => 'P', 'status' => 'present', 'uncertain' => false],
                        ['mark' => 'P', 'status' => 'present', 'uncertain' => false],
                    ]),
                ],
            ],
            'warnings' => [
                'Mode simulation actif (SMART_SCAN_DRIVER=mock) : vérifiez les données avant enregistrement.',
            ],
        ];
    }

    protected function mockGrades(string $s1, string $s2, string $s3, array $options): array
    {
        $maxScore = (float) ($options['max_score'] ?? 20);

        return [
            'document_meta' => [
                'detected_class'     => 'Classe détectée (mode démo)',
                'detected_subject'   => null,
                'detected_exam_type' => 'Devoir',
                'detected_title'     => 'Contrôle n°1',
                'detected_date'      => now()->toDateString(),
                'detected_max_score' => $maxScore,
            ],
            'rows' => [
                [
                    'row_index'   => 1,
                    'raw_name'    => $s1,
                    'raw_score'   => '16.5',
                    'score'       => min(16.5, $maxScore),
                    'max_score'   => $maxScore,
                    'is_absent'   => false,
                    'comment'     => 'Très bon travail',
                    'uncertain'   => false,
                    'reason'      => null,
                ],
                [
                    'row_index'   => 2,
                    'raw_name'    => $s2,
                    'raw_score'   => '13/14?',
                    'score'       => min(13.5, $maxScore),
                    'max_score'   => $maxScore,
                    'is_absent'   => false,
                    'comment'     => 'Surcharge sur le chiffre des unités',
                    'uncertain'   => true,
                    'reason'      => 'Rature détectée sur la note',
                ],
                [
                    'row_index'   => 3,
                    'raw_name'    => $s3,
                    'raw_score'   => '11',
                    'score'       => min(11.0, $maxScore),
                    'max_score'   => $maxScore,
                    'is_absent'   => false,
                    'comment'     => null,
                    'uncertain'   => true,
                    'reason'      => 'Nom manuscrit incertain',
                ],
            ],
            'warnings' => [
                'Mode simulation actif (SMART_SCAN_DRIVER=mock) : vérifiez les notes et noms avant enregistrement.',
            ],
        ];
    }

    protected function mockEvaluations(string $s1, string $s2, string $s3): array
    {
        return [
            'document_meta' => [
                'detected_class'   => 'Classe détectée (mode démo)',
                'detected_teacher' => null,
                'detected_date'    => now()->toDateString(),
                'detected_scale'   => '1 à 5 étoiles',
            ],
            'rows' => [
                [
                    'row_index'  => 1,
                    'raw_name'   => $s1,
                    'raw_rating' => '5/5',
                    'stars'      => 5,
                    'comment'    => 'Élève sérieux, attentif et très impliqué en classe.',
                    'criteria'   => [
                        ['label' => 'Participation', 'value' => 'Excellente'],
                        ['label' => 'Comportement', 'value' => 'Exemplaire'],
                    ],
                    'uncertain'  => false,
                    'reason'     => null,
                ],
                [
                    'row_index'  => 2,
                    'raw_name'   => $s2,
                    'raw_rating' => '3 ou 4',
                    'stars'      => 3,
                    'comment'    => 'Peut mieux faire, quelques bavardages.',
                    'criteria'   => [
                        ['label' => 'Assiduité', 'value' => 'Moyenne'],
                    ],
                    'uncertain'  => true,
                    'reason'     => 'Case cochée entre 3 et 4 étoiles',
                ],
                [
                    'row_index'  => 3,
                    'raw_name'   => $s3,
                    'raw_rating' => '4',
                    'stars'      => 4,
                    'comment'    => 'Bon comportement général.',
                    'criteria'   => [],
                    'uncertain'  => true,
                    'reason'     => 'Nom manuscrit incertain',
                ],
            ],
            'warnings' => [
                'Mode simulation actif (SMART_SCAN_DRIVER=mock) : vérifiez les évaluations avant enregistrement.',
            ],
        ];
    }

    protected function introduceHandwritingTypo(string $name): string
    {
        $len = mb_strlen($name, 'UTF-8');
        if ($len < 5) {
            return $name . 'a';
        }
        // Swap or replace one character near the middle to trigger a realistic "medium" fuzzy match
        $pos = (int) floor($len / 2);
        return mb_substr($name, 0, $pos, 'UTF-8') . 'x' . mb_substr($name, $pos + 1, null, 'UTF-8');
    }
}
