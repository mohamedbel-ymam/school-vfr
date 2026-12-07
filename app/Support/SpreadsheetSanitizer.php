<?php

namespace App\Support;

/**
 * Prevents spreadsheet formula injection (CSV/XLSX) when exporting user-supplied text.
 */
class SpreadsheetSanitizer
{
    public static function cell(?string $value): string
    {
        if ($value === null || $value === '') {
            return '';
        }

        $trimmed = ltrim($value);
        if ($trimmed !== '' && in_array($trimmed[0], ['=', '+', '-', '@', "\t", "\r"], true)) {
            return "'" . $value;
        }

        return $value;
    }
}
