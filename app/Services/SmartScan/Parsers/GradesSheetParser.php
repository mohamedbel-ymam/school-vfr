<?php

namespace App\Services\SmartScan\Parsers;

use App\Services\SmartScan\Contracts\DocumentScanParserInterface;

/**
 * Modular parser for student grade sheets.
 *
 * PHASE 2 CALIBRATION POINT:
 * Once real blank + handwritten grade sheets are provided, update ONLY
 * `buildPrompt()`, `normalize()`, and `schemaVersion()` here.
 */
class GradesSheetParser implements DocumentScanParserInterface
{
    public function type(): string
    {
        return 'grades';
    }

    public function schemaVersion(): string
    {
        return 'grades-v1-generic';
    }

    public function buildPrompt(array $context): string
    {
        $degreeName  = (string) ($context['degree_name'] ?? 'Non précisée');
        $subjectName = (string) ($context['subject_name'] ?? '');
        $maxScore    = $context['max_score'] ?? 20;
        $term        = (string) ($context['term'] ?? 'S1');

        $subjectLine = $subjectName !== '' ? "Matière sélectionnée : {$subjectName}\n" : '';

        return <<<PROMPT
Tu es un assistant d'extraction de données scolaires haute précision.
Analyse cette image ou ce PDF représentant une **feuille de notes des étudiants** (tableau imprimé ou manuscrit avec notes chiffrées, décimales avec virgule ou point, ratures ou mentions d'absence).

Contexte connu :
Classe / Niveau : {$degreeName}
{$subjectLine}Semestre cible : {$term}
Barème indicatif : /{$maxScore}

Consignes strictes :
1. Ne suppose PAS une mise en page fixe des colonnes : repère automatiquement la colonne des noms d'élèves, la note principale et l'éventuelle remarque.
2. Transcris EXACTEMENT le nom lu sur la feuille dans `raw_name`.
3. Convertis la note en nombre décimal avec point dans `score` (ex: `14,5` -> `14.5`). Conserve le texte brut lu dans `raw_score` (ex: `14,5`, `Abs`, `12/13?`).
4. Si un élève est marqué absent à l'examen (`Abs`, `Absent`, `-`), mets `is_absent: true` et `score: null`.
5. Mets `uncertain: true` et renseigne `reason` si la note est raturée, surchargée, supérieure au barème, manquante ou difficile à lire, ou si le nom est peu lisible.
6. Extrais les informations d'en-tête si visibles (type d'examen, titre, date au format YYYY-MM-DD, barème maximal).
7. Retourne UNIQUEMENT le JSON conforme au schéma fourni.
PROMPT;
    }

    public function responseSchema(): array
    {
        return [
            'type'       => 'OBJECT',
            'required'   => ['rows'],
            'properties' => [
                'document_meta' => [
                    'type'       => 'OBJECT',
                    'properties' => [
                        'detected_class'     => ['type' => 'STRING', 'nullable' => true],
                        'detected_subject'   => ['type' => 'STRING', 'nullable' => true],
                        'detected_exam_type' => ['type' => 'STRING', 'nullable' => true],
                        'detected_title'     => ['type' => 'STRING', 'nullable' => true],
                        'detected_date'      => ['type' => 'STRING', 'nullable' => true],
                        'detected_max_score' => ['type' => 'NUMBER', 'nullable' => true],
                    ],
                ],
                'rows' => [
                    'type'  => 'ARRAY',
                    'items' => [
                        'type'       => 'OBJECT',
                        'required'   => ['raw_name'],
                        'properties' => [
                            'row_index' => ['type' => 'INTEGER', 'nullable' => true],
                            'raw_name'  => ['type' => 'STRING'],
                            'raw_score' => ['type' => 'STRING', 'nullable' => true],
                            'score'     => ['type' => 'NUMBER', 'nullable' => true],
                            'max_score' => ['type' => 'NUMBER', 'nullable' => true],
                            'is_absent' => ['type' => 'BOOLEAN', 'nullable' => true],
                            'comment'   => ['type' => 'STRING', 'nullable' => true],
                            'uncertain' => ['type' => 'BOOLEAN', 'nullable' => true],
                            'reason'    => ['type' => 'STRING', 'nullable' => true],
                        ],
                    ],
                ],
                'warnings' => [
                    'type'  => 'ARRAY',
                    'items' => ['type' => 'STRING'],
                ],
            ],
        ];
    }

    public function normalize(array $raw, array $context): array
    {
        $defaultMax = (float) ($context['max_score'] ?? data_get($raw, 'document_meta.detected_max_score') ?? 20);
        if ($defaultMax <= 0) {
            $defaultMax = 20.0;
        }

        $normalizedRows = [];
        $rawRows = is_array($raw['rows'] ?? null) ? $raw['rows'] : [];

        foreach ($rawRows as $i => $row) {
            $rawName = trim((string) ($row['raw_name'] ?? ''));
            if ($rawName === '') {
                continue;
            }

            $isAbsent = (bool) ($row['is_absent'] ?? false);
            $rawScore = isset($row['raw_score']) ? trim((string) $row['raw_score']) : null;
            $score    = isset($row['score']) && is_numeric($row['score']) ? round((float) $row['score'], 2) : null;

            // Fallback numeric parse from raw_score (supports French comma decimals like "14,25")
            if ($score === null && !$isAbsent && $rawScore !== null && $rawScore !== '') {
                $cleanNum = str_replace(',', '.', $rawScore);
                if (is_numeric($cleanNum)) {
                    $score = round((float) $cleanNum, 2);
                }
            }

            $rowMax = isset($row['max_score']) && is_numeric($row['max_score']) && (float) $row['max_score'] > 0
                ? round((float) $row['max_score'], 2)
                : $defaultMax;

            $uncertain = (bool) ($row['uncertain'] ?? false);
            $reason    = isset($row['reason']) && trim((string) $row['reason']) !== '' ? trim((string) $row['reason']) : null;

            if (!$isAbsent && $score === null) {
                $uncertain = true;
                $reason    = $reason ?? 'Note absente ou illisible';
            } elseif ($score !== null && ($score < 0 || $score > $rowMax)) {
                $uncertain = true;
                $reason    = $reason ?? "Note ({$score}) hors barème (0 à {$rowMax})";
            }

            $normalizedRows[] = [
                'row_index'     => isset($row['row_index']) ? (int) $row['row_index'] : ($i + 1),
                'raw_name'      => $rawName,
                'raw_score'     => $rawScore,
                'score'         => $score,
                'max_score'     => $rowMax,
                'is_absent'     => $isAbsent,
                'comment'       => isset($row['comment']) && trim((string) $row['comment']) !== '' ? trim((string) $row['comment']) : null,
                'row_uncertain' => $uncertain,
                'reason'        => $reason,
            ];
        }

        $warnings = array_values(array_filter(array_map(
            fn ($w) => trim((string) $w),
            is_array($raw['warnings'] ?? null) ? $raw['warnings'] : []
        )));

        return [
            'meta' => [
                'detected_class'     => data_get($raw, 'document_meta.detected_class'),
                'detected_subject'   => data_get($raw, 'document_meta.detected_subject'),
                'detected_exam_type' => data_get($raw, 'document_meta.detected_exam_type'),
                'detected_title'     => data_get($raw, 'document_meta.detected_title'),
                'detected_date'      => $this->normalizeDate(data_get($raw, 'document_meta.detected_date')),
                'detected_max_score' => $defaultMax,
            ],
            'warnings' => $warnings,
            'rows'     => $normalizedRows,
        ];
    }

    protected function normalizeDate(mixed $value): ?string
    {
        if (!is_string($value) || trim($value) === '') {
            return null;
        }
        $v = trim($value);
        if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $v)) {
            return $v;
        }
        if (preg_match('/^(\d{2})\/(\d{2})\/(\d{4})$/', $v, $m)) {
            return "{$m[3]}-{$m[2]}-{$m[1]}";
        }
        return null;
    }
}
