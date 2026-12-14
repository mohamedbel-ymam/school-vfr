<?php

namespace App\Support;

use Illuminate\Support\Str;

class NameNormalizer
{
    /**
     * Normalize a full name for strict accent/case/whitespace-insensitive matching.
     * Example: "  Élodie   D'Amour  " -> "elodie d'amour"
     */
    public static function normalize(string $value): string
    {
        $ascii = Str::ascii(trim($value));
        $lower = mb_strtolower($ascii, 'UTF-8');
        // Replace punctuation/hyphens with spaces and collapse multiple spaces
        $cleaned = preg_replace('/[^\p{L}\p{N}\s]+/u', ' ', $lower) ?? $lower;
        return trim(preg_replace('/\s+/u', ' ', $cleaned) ?? $cleaned);
    }

    /**
     * Combine first and last name in canonical form.
     */
    public static function combine(string $firstName, string $lastName): string
    {
        return trim(preg_replace('/\s+/u', ' ', trim($firstName) . ' ' . trim($lastName)) ?? '');
    }

    /**
     * Return both normalized orders ("first last" and "last first") so matching
     * tolerates students swapping nom/prénom while still strictly matching whitelist rows.
     *
     * @return array<int, string>
     */
    public static function candidates(string $firstName, string $lastName): array
    {
        $a = self::normalize(self::combine($firstName, $lastName));
        $b = self::normalize(self::combine($lastName, $firstName));

        return array_values(array_unique(array_filter([$a, $b])));
    }
}
