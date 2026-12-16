<?php

namespace App\Services\SmartScan\Parsers;

use App\Services\SmartScan\Contracts\DocumentScanParserInterface;

/**
 * Modular parser for weekly paper attendance sheets.
 *
 * PHASE 2 CALIBRATION POINT:
 * Once real blank + handwritten attendance sheets are provided, update ONLY
 * `buildPrompt()`, `normalizeStatus()`, and `schemaVersion()` here.
 */
class AbsenceSheetParser implements DocumentScanParserInterface
{
    public function type(): string
    {
        return 'absences';
    }

    public function schemaVersion(): string
    {
        return 'absences-v1-generic';
    }

    public function buildPrompt(array $context): string
    {
        $degreeName = (string) ($context['degree_name'] ?? 'Non précisée');
        $groupName  = (string) ($context['group_name'] ?? '');
        $weekNumber = $context['week_number'] ?? null;
        $year       = $context['year'] ?? null;
        $sessions   = is_array($context['sessions'] ?? null) ? $context['sessions'] : [];

        $sessionsHint = '';
        if (!empty($sessions)) {
            $lines = [];
            foreach ($sessions as $idx => $s) {
                $lines[] = sprintf(
                    '  - Colonne #%d : %s %s (%s)',
                    $idx,
                    $s['date'] ?? '',
                    $s['start_time'] ?? '',
                    $s['subject_name'] ?? 'Séance'
                );
            }
            $sessionsHint = "Séances connues pour cette semaine (ordre indicatif) :\n" . implode("\n", $lines) . "\n";
        }

        $groupLine = $groupName !== '' ? "Groupe ciblé : {$groupName}\n" : '';
        $weekLine  = ($weekNumber && $year) ? "Semaine cible : S{$weekNumber} / {$year}\n" : '';

        return <<<PROMPT
Tu es un assistant d'extraction de données scolaires haute précision.
Analyse cette image ou ce PDF représentant une **feuille d'absence hebdomadaire** (tableau pouvant contenir de l'écriture manuscrite, des coches, des croix, des ratures et des abréviations).

Contexte connu :
Classe / Niveau : {$degreeName}
{$groupLine}{$weekLine}{$sessionsHint}
Consignes strictes :
1. Ne suppose PAS une mise en page fixe : détecte les colonnes de séances/jours réellement visibles sur la feuille (indexées 0, 1, 2...).
2. Pour chaque ligne élève du tableau, transcris EXACTEMENT le nom tel qu'il apparaît sur la feuille dans `raw_name` (ne l'invente jamais).
3. Pour chaque colonne/séance d'une ligne élève, lis le symbole manuscrit (`raw_mark`) et normalise `status` uniquement parmi :
   - `present` : case vide quand seules les absences sont cochées, ou `P`, `✓`, `présent`
   - `absent` : `A`, `Abs`, `X` / croix indiquant absence
   - `retard` : `R`, `Ret`, mention de retard
   - `absence_justifiee` : `J`, `AJ`, `Justifié`
   - `not_marked` : séance annulée, non remplie ou illisible
4. Mets `uncertain: true` sur toute cellule raturée, ambiguë ou peu lisible, et sur toute ligne dont le nom est difficile à lire.
5. Si des remarques globales (ex: feuille tronquée, photo floue, convention coche/vide ambiguë) existent, ajoute-les dans `warnings`.
6. Retourne UNIQUEMENT le JSON conforme au schéma fourni.
PROMPT;
    }

    public function responseSchema(): array
    {
        return [
            'type'       => 'OBJECT',
            'required'   => ['columns', 'rows'],
            'properties' => [
                'document_meta' => [
                    'type'       => 'OBJECT',
                    'properties' => [
                        'detected_class' => ['type' => 'STRING', 'nullable' => true],
                        'detected_week'  => ['type' => 'STRING', 'nullable' => true],
                        'notes'          => ['type' => 'STRING', 'nullable' => true],
                    ],
                ],
                'columns' => [
                    'type'  => 'ARRAY',
                    'items' => [
                        'type'       => 'OBJECT',
                        'required'   => ['column_index', 'label'],
                        'properties' => [
                            'column_index' => ['type' => 'INTEGER'],
                            'label'        => ['type' => 'STRING'],
                            'date'         => ['type' => 'STRING', 'nullable' => true],
                            'slot'         => ['type' => 'STRING', 'nullable' => true],
                        ],
                    ],
                ],
                'rows' => [
                    'type'  => 'ARRAY',
                    'items' => [
                        'type'       => 'OBJECT',
                        'required'   => ['raw_name', 'entries'],
                        'properties' => [
                            'row_index' => ['type' => 'INTEGER', 'nullable' => true],
                            'raw_name'  => ['type' => 'STRING'],
                            'uncertain' => ['type' => 'BOOLEAN', 'nullable' => true],
                            'entries'   => [
                                'type'  => 'ARRAY',
                                'items' => [
                                    'type'       => 'OBJECT',
                                    'required'   => ['column_index', 'status'],
                                    'properties' => [
                                        'column_index' => ['type' => 'INTEGER'],
                                        'column_label' => ['type' => 'STRING', 'nullable' => true],
                                        'raw_mark'     => ['type' => 'STRING', 'nullable' => true],
                                        'status'       => ['type' => 'STRING'],
                                        'uncertain'    => ['type' => 'BOOLEAN', 'nullable' => true],
                                        'note'         => ['type' => 'STRING', 'nullable' => true],
                                    ],
                                ],
                            ],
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
        $sessions = is_array($context['sessions'] ?? null) ? array_values($context['sessions']) : [];
        $rawCols  = is_array($raw['columns'] ?? null) ? array_values($raw['columns']) : [];

        // Map detected paper columns to DB attendance sessions by date/slot or positional order
        $normalizedColumns = [];
        foreach ($rawCols as $idx => $col) {
            $colIndex = isset($col['column_index']) ? (int) $col['column_index'] : $idx;
            $label    = trim((string) ($col['label'] ?? ('Séance ' . ($idx + 1))));
            $date     = isset($col['date']) && trim((string) $col['date']) !== '' ? trim((string) $col['date']) : null;
            $slot     = isset($col['slot']) && trim((string) $col['slot']) !== '' ? trim((string) $col['slot']) : null;

            $matchedSessionId = $this->resolveSessionId($sessions, $idx, $date, $slot);

            $normalizedColumns[] = [
                'column_index' => $colIndex,
                'label'        => $label,
                'date'         => $date,
                'slot'         => $slot,
                'session_id'   => $matchedSessionId,
            ];
        }

        // If Vision did not return explicit columns but DB sessions exist, expose DB sessions as columns
        if (empty($normalizedColumns) && !empty($sessions)) {
            foreach ($sessions as $idx => $s) {
                $normalizedColumns[] = [
                    'column_index' => $idx,
                    'label'        => trim(($s['date'] ?? '') . ' ' . ($s['start_time'] ?? '') . ' ' . ($s['subject_name'] ?? '')),
                    'date'         => $s['date'] ?? null,
                    'slot'         => $s['start_time'] ?? null,
                    'session_id'   => $s['id'] ?? null,
                ];
            }
        }

        $colByIndex = [];
        foreach ($normalizedColumns as $c) {
            $colByIndex[$c['column_index']] = $c;
        }

        $normalizedRows = [];
        $rawRows = is_array($raw['rows'] ?? null) ? $raw['rows'] : [];

        foreach ($rawRows as $i => $row) {
            $rawName = trim((string) ($row['raw_name'] ?? ''));
            if ($rawName === '') {
                continue;
            }

            $entries = [];
            $hasUncertainCell = false;
            $rawEntries = is_array($row['entries'] ?? null) ? $row['entries'] : [];

            foreach ($rawEntries as $eIdx => $entry) {
                $colIdx = isset($entry['column_index']) ? (int) $entry['column_index'] : $eIdx;
                $colRef = $colByIndex[$colIdx] ?? null;

                $rawMark = isset($entry['raw_mark']) ? trim((string) $entry['raw_mark']) : null;
                $status  = $this->normalizeStatus((string) ($entry['status'] ?? ''), $rawMark);
                $cellUncertain = (bool) ($entry['uncertain'] ?? false);

                if ($status === 'not_marked' && $rawMark !== null && $rawMark !== '') {
                    $cellUncertain = true;
                }
                if ($cellUncertain) {
                    $hasUncertainCell = true;
                }

                $entries[] = [
                    'column_index' => $colIdx,
                    'column_label' => $colRef['label'] ?? trim((string) ($entry['column_label'] ?? ('Séance ' . ($colIdx + 1)))),
                    'session_id'   => $colRef['session_id'] ?? null,
                    'raw_mark'     => $rawMark,
                    'status'       => $status,
                    'uncertain'    => $cellUncertain,
                    'note'         => isset($entry['note']) && trim((string) $entry['note']) !== '' ? trim((string) $entry['note']) : null,
                ];
            }

            $normalizedRows[] = [
                'row_index'     => isset($row['row_index']) ? (int) $row['row_index'] : ($i + 1),
                'raw_name'      => $rawName,
                'entries'       => $entries,
                'row_uncertain' => (bool) ($row['uncertain'] ?? false) || $hasUncertainCell,
            ];
        }

        $warnings = array_values(array_filter(array_map(
            fn ($w) => trim((string) $w),
            is_array($raw['warnings'] ?? null) ? $raw['warnings'] : []
        )));

        if (empty($sessions)) {
            $warnings[] = "Aucune séance n'est encore planifiée dans la base pour cette classe/semaine. Vérifiez l'emploi du temps ou sélectionnez la bonne semaine avant d'enregistrer.";
        }

        return [
            'meta' => [
                'detected_class' => data_get($raw, 'document_meta.detected_class'),
                'detected_week'  => data_get($raw, 'document_meta.detected_week'),
                'notes'          => data_get($raw, 'document_meta.notes'),
                'columns'        => $normalizedColumns,
            ],
            'warnings' => $warnings,
            'rows'     => $normalizedRows,
        ];
    }

    protected function resolveSessionId(array $sessions, int $position, ?string $date, ?string $slot): ?int
    {
        if (empty($sessions)) {
            return null;
        }

        // 1. Exact date + start_time match
        if ($date !== null) {
            foreach ($sessions as $s) {
                if (($s['date'] ?? null) === $date) {
                    if ($slot === null || str_starts_with((string) ($s['start_time'] ?? ''), substr($slot, 0, 5))) {
                        return isset($s['id']) ? (int) $s['id'] : null;
                    }
                }
            }
        }

        // 2. Positional fallback when paper columns align with weekly schedule order
        if (isset($sessions[$position]['id'])) {
            return (int) $sessions[$position]['id'];
        }

        return null;
    }

    protected function normalizeStatus(string $status, ?string $rawMark): string
    {
        $val = mb_strtolower(trim($status), 'UTF-8');
        $map = [
            'present'           => 'present',
            'presence'          => 'present',
            'présent'           => 'present',
            'p'                 => 'present',
            'absent'            => 'absent',
            'absence'           => 'absent',
            'abs'               => 'absent',
            'a'                 => 'absent',
            'retard'            => 'retard',
            'late'              => 'retard',
            'ret'               => 'retard',
            'r'                 => 'retard',
            'absence_justifiee' => 'absence_justifiee',
            'justifie'          => 'absence_justifiee',
            'justifiee'         => 'absence_justifiee',
            'justifié'          => 'absence_justifiee',
            'justifiée'         => 'absence_justifiee',
            'aj'                => 'absence_justifiee',
            'j'                 => 'absence_justifiee',
            'not_marked'        => 'not_marked',
        ];

        if (isset($map[$val])) {
            return $map[$val];
        }

        if ($rawMark !== null) {
            $mark = mb_strtolower(trim($rawMark), 'UTF-8');
            if (isset($map[$mark])) {
                return $map[$mark];
            }
        }

        return 'not_marked';
    }
}
