<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * Validates structured JSON payloads (`custom_parameters`, `default_parameters`, `recorded_data`)
 * against oversized payloads, excessive nesting depth, prototype pollution keys, and XSS strings.
 */
class SafeJsonPayload implements ValidationRule
{
    private const FORBIDDEN_KEYS = ['__proto__', 'constructor', 'prototype'];

    private const DANGEROUS_PATTERN = '/<\s*\/?\s*(script|iframe|object|embed|svg|style)\b|javascript\s*:|on[a-z]+\s*=/i';

    public function __construct(
        private readonly int $maxBytes = 16384,
        private readonly int $maxDepth = 4,
        private readonly int $maxNodes = 250,
        private readonly int $maxStringLength = 500,
    ) {}

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (!is_array($value)) {
            $fail("Le champ {$attribute} doit être un objet JSON valide.");
            return;
        }

        $encoded = json_encode($value, JSON_UNESCAPED_UNICODE);
        if ($encoded === false) {
            $fail("Le champ {$attribute} contient des données JSON non encodables.");
            return;
        }

        if (strlen($encoded) > $this->maxBytes) {
            $kb = (int) ceil($this->maxBytes / 1024);
            $fail("Le champ {$attribute} dépasse la taille maximale autorisée ({$kb} Ko).");
            return;
        }

        $nodeCount = 0;
        $error = $this->inspectRecursive($value, 1, $nodeCount);

        if ($error !== null) {
            $fail($error);
        }
    }

    private function inspectRecursive(mixed $node, int $depth, int &$nodeCount): ?string
    {
        if ($depth > $this->maxDepth) {
            return "La profondeur de la structure JSON dépasse la limite autorisée ({$this->maxDepth} niveaux).";
        }

        if (is_array($node)) {
            foreach ($node as $key => $val) {
                $nodeCount++;
                if ($nodeCount > $this->maxNodes) {
                    return "Le payload JSON contient trop d'éléments (limite : {$this->maxNodes}).";
                }

                if (is_string($key)) {
                    if (strlen($key) > 80) {
                        return 'Une clé JSON dépasse la longueur maximale autorisée (80 caractères).';
                    }
                    if (in_array(strtolower($key), self::FORBIDDEN_KEYS, true)) {
                        return 'Clé JSON interdite détectée.';
                    }
                    if (preg_match(self::DANGEROUS_PATTERN, $key)) {
                        return 'Contenu potentiellement malveillant détecté dans une clé JSON.';
                    }
                }

                $childErr = $this->inspectRecursive($val, $depth + 1, $nodeCount);
                if ($childErr !== null) {
                    return $childErr;
                }
            }

            return null;
        }

        if (is_string($node)) {
            if (mb_strlen($node) > $this->maxStringLength) {
                return "Une valeur texte dans le JSON dépasse {$this->maxStringLength} caractères.";
            }
            if (preg_match(self::DANGEROUS_PATTERN, $node)) {
                return 'Contenu potentiellement malveillant détecté dans les données JSON.';
            }
            return null;
        }

        if (is_int($node) || is_float($node)) {
            if (is_float($node) && (is_nan($node) || is_infinite($node))) {
                return 'Valeur numérique invalide (NaN/Infinity) dans le JSON.';
            }
            return null;
        }

        if (is_bool($node) || is_null($node)) {
            return null;
        }

        return 'Type de valeur JSON non pris en charge.';
    }
}
