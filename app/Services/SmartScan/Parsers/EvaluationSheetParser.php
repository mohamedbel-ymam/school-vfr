<?php

namespace App\Services\SmartScan\Parsers;

use App\Services\SmartScan\Contracts\DocumentScanParserInterface;

/**
 * Modular parser for teacher-on-student evaluation sheets (stars 1..5 + written appreciation).
 *
 * PHASE 2 CALIBRATION POINT:
 * Once real blank + handwritten evaluation sheets are provided, update ONLY
 * `buildPrompt()`, `normalize()`, and `schemaVersion()` here.
 */
class EvaluationSheetParser implements DocumentScanParserInterface
{
    public function type(): string
    {
        return 'evaluations';
    }

    public function schemaVersion(): string
    {
        return 'evaluations-v1-generic';
    }

    public function buildPrompt(array $context): string
    {
        $degreeName  = (string) ($context['degree_name'] ?? 'Non précisée');
        $teacherName = (string) ($context['teacher_name'] ?? '');
        $term        = (string) ($context['term'] ?? 'S1');

        $teacherLine = $teacherName !== '' ? "Enseignant sélectionné : {$teacherName}\n" : '';

        return <<<PROMPT
Tu es un assistant d'extraction de données scolaires haute précision.
Analyse cette image ou ce PDF représentant une **fiche d'évaluation du professeur sur un ou plusieurs élèves** (étoiles, cases cochées, niveaux qualitatifs ou appréciations manuscrites).

Contexte connu :
Classe / Niveau : {$degreeName}
{$teacherLine}Semestre cible : {$term}

Consignes strictes :
1. La fiche peut concerner UN seul élève (fiche individuelle) ou PLUSIEURS élèves (tableau récapitulatif). Retourne chaque élève évalué dans `rows`.
2. Transcris EXACTEMENT le nom de l'élève tel qu'il apparaît sur la feuille dans `raw_name`.
3. Extrais la note globale en étoiles entière de 1 à 5 dans `stars` :
   - 5 = Excellent / Très bien / 5 étoiles
   - 4 = Bien / 4 étoiles
   - 3 = Moyen / Assez bien / 3 étoiles
   - 2 = Insuffisant / Passable / 2 étoiles
   - 1 = Très insuffisant / À revoir / 1 étoile
   Conserve la mention originale lue sur le papier dans `raw_rating`.
4. Transcris fidèlement le texte / l'appréciation manuscrite du professeur dans `comment` (lisible par l'élève et les parents).
5. Si la feuille contient des sous-critères (ex: Comportement, Participation, Assiduité, Devoirs), extrais-les dans `criteria` (`label` + `value`).
6. Mets `uncertain: true` et renseigne `reason` si l'appréciation, la note ou le nom comporte une rature, une ambiguïté ou un passage illisible.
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
                        'detected_class'   => ['type' => 'STRING', 'nullable' => true],
                        'detected_teacher' => ['type' => 'STRING', 'nullable' => true],
                        'detected_date'    => ['type' => 'STRING', 'nullable' => true],
                        'detected_scale'   => ['type' => 'STRING', 'nullable' => true],
                    ],
                ],
                'rows' => [
                    'type'  => 'ARRAY',
                    'items' => [
                        'type'       => 'OBJECT',
                        'required'   => ['raw_name'],
                        'properties' => [
                            'row_index'  => ['type' => 'INTEGER', 'nullable' => true],
                            'raw_name'   => ['type' => 'STRING'],
                            'raw_rating' => ['type' => 'STRING', 'nullable' => true],
                            'stars'      => ['type' => 'INTEGER', 'nullable' => true],
                            'comment'    => ['type' => 'STRING', 'nullable' => true],
                            'criteria'   => [
                                'type'  => 'ARRAY',
                                'items' => [
                                    'type'       => 'OBJECT',
                                    'required'   => ['label', 'value'],
                                    'properties' => [
                                        'label' => ['type' => 'STRING'],
                                        'value' => ['type' => 'STRING'],
                                    ],
                                ],
                            ],
                            'uncertain'  => ['type' => 'BOOLEAN', 'nullable' => true],
                            'reason'     => ['type' => 'STRING', 'nullable' => true],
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
        $normalizedRows = [];
        $rawRows = is_array($raw['rows'] ?? null) ? $raw['rows'] : [];

        foreach ($rawRows as $i => $row) {
            $rawName = trim((string) ($row['raw_name'] ?? ''));
            if ($rawName === '') {
                continue;
            }

            $stars = isset($row['stars']) && is_numeric($row['stars'])
                ? (int) round((float) $row['stars'])
                : null;

            $uncertain = (bool) ($row['uncertain'] ?? false);
            $reason    = isset($row['reason']) && trim((string) $row['reason']) !== '' ? trim((string) $row['reason']) : null;

            if ($stars === null || $stars < 1 || $stars > 5) {
                $stars     = $stars !== null ? max(1, min(5, $stars)) : null;
                $uncertain = true;
                $reason    = $reason ?? 'Nombre d\'étoiles (1 à 5) à confirmer';
            }

            $criteria = [];
            if (is_array($row['criteria'] ?? null)) {
                foreach ($row['criteria'] as $c) {
                    $lbl = trim((string) ($c['label'] ?? ''));
                    $val = trim((string) ($c['value'] ?? ''));
                    if ($lbl !== '' && $val !== '') {
                        $criteria[] = ['label' => $lbl, 'value' => $val];
                    }
                }
            }

            $comment = isset($row['comment']) && trim((string) $row['comment']) !== ''
                ? trim((string) $row['comment'])
                : null;

            // If no main comment was extracted but sub-criteria exist, synthesize a readable summary
            if ($comment === null && !empty($criteria)) {
                $comment = implode(' · ', array_map(fn ($c) => "{$c['label']}: {$c['value']}", $criteria));
            }

            $normalizedRows[] = [
                'row_index'     => isset($row['row_index']) ? (int) $row['row_index'] : ($i + 1),
                'raw_name'      => $rawName,
                'raw_rating'    => isset($row['raw_rating']) ? trim((string) $row['raw_rating']) : null,
                'stars'         => $stars,
                'comment'       => $comment,
                'criteria'      => $criteria,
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
                'detected_class'   => data_get($raw, 'document_meta.detected_class'),
                'detected_teacher' => data_get($raw, 'document_meta.detected_teacher'),
                'detected_date'    => $this->normalizeDate(data_get($raw, 'document_meta.detected_date')),
                'detected_scale'   => data_get($raw, 'document_meta.detected_scale'),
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
