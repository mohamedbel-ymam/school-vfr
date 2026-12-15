<?php

namespace App\Support;

use Illuminate\Support\Str;

class NameNormalizer
{
    /**
     * Normalize a full name for strict accent/case/whitespace-insensitive matching.
     * Example: "  Élodie   D'Amour  " -> "elodie d amour"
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
     * Compact alphanumeric form with all spaces removed.
     * Allows matching Moroccan compound names like "Abde rrahmane essafi" == "Abderrahmane Essafi".
     */
    public static function compact(string $value): string
    {
        return str_replace(' ', '', self::normalize($value));
    }

    /**
     * Order-insensitive sorted token signature.
     * Allows matching "El Ghazri Salaheddine" == "Salaheddine El Ghazri".
     */
    public static function sortedSignature(string $value): string
    {
        $tokens = array_values(array_filter(explode(' ', self::normalize($value))));
        sort($tokens, SORT_STRING);
        return implode(' ', $tokens);
    }

    /**
     * Strip common trailing class/level suffixes imported from contact lists (tc, 1bscexp, 1scmath, etc.).
     */
    public static function stripLevelSuffix(string $value): string
    {
        $cleaned = preg_replace(
            '/\s+(tc|tcs|1bscexp|1scmath|1bac\s*sm|1bac\s*se|1bac|2bac|3ac)\b\.?$/iu',
            '',
            trim($value)
        ) ?? trim($value);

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
     * Return both normalized orders ("first last" and "last first").
     *
     * @return array<int, string>
     */
    public static function candidates(string $firstName, string $lastName): array
    {
        $a = self::normalize(self::combine($firstName, $lastName));
        $b = self::normalize(self::combine($lastName, $firstName));

        return array_values(array_unique(array_filter([$a, $b])));
    }

    /**
     * Determine whether two full names match cleanly across case, accents,
     * word order, or compound-name spacing (e.g. "Abde rrahmane" vs "Abderrahmane").
     */
    public static function matches(string $firstName, string $lastName, string $storedFullName): bool
    {
        $storedNorm = self::normalize($storedFullName);
        if ($storedNorm === '') {
            return false;
        }

        // 1. Direct normalized match in either order ("first last" or "last first")
        $candidates = self::candidates($firstName, $lastName);
        if (in_array($storedNorm, $candidates, true)) {
            return true;
        }

        // 2. Order-insensitive sorted token match ("El Ghazri Salaheddine" == "Salaheddine El Ghazri")
        $storedSorted = self::sortedSignature($storedFullName);
        $inputSorted  = self::sortedSignature(self::combine($firstName, $lastName));
        if ($storedSorted !== '' && $storedSorted === $inputSorted) {
            return true;
        }

        // 3. Compact no-space match in either order ("Abde rrahmane essafi" == "Abderrahmane Essafi")
        $storedCompact = self::compact($storedFullName);
        $compactA = self::compact(self::combine($firstName, $lastName));
        $compactB = self::compact(self::combine($lastName, $firstName));

        return $storedCompact !== '' && ($storedCompact === $compactA || $storedCompact === $compactB);
    }
}
