<?php

namespace App\Services\SmartScan\Contracts;

interface DocumentScanParserInterface
{
    /**
     * Canonical document type key: 'absences' | 'grades' | 'evaluations'.
     */
    public function type(): string;

    /**
     * Calibration version tag (bump when calibrating against real paper templates in Phase 2).
     */
    public function schemaVersion(): string;

    /**
     * Build the multimodal Vision prompt using runtime context (class, week/sessions, subject, etc.).
     * Paper column layouts are intentionally NOT hardcoded so Phase 2 calibration only edits this parser.
     *
     * @param  array<string, mixed> $context
     */
    public function buildPrompt(array $context): string;

    /**
     * Strict JSON Schema passed to the Vision API (Gemini responseSchema format).
     *
     * @return array<string, mixed>
     */
    public function responseSchema(): array;

    /**
     * Normalize raw structured JSON from the Vision provider into a clean,
     * typed structure ready for fuzzy matching and frontend interactive validation.
     *
     * @param  array<string, mixed> $raw
     * @param  array<string, mixed> $context
     * @return array{
     *     meta: array<string, mixed>,
     *     warnings: array<int, string>,
     *     rows: array<int, array<string, mixed>>
     * }
     */
    public function normalize(array $raw, array $context): array;
}
