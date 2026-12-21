<?php

namespace App\Services\Notifications;

use Carbon\Carbon;
use Illuminate\Notifications\DatabaseNotification;

class NotificationDateResolver
{
    /**
     * Resolve the scheduled/target date-time of a database notification, if any.
     *
     * Supported notification payloads:
     * - info_session_reminder: session_date + session_time (or created_at date + session_time)
     * - event.published: ends_at (preferred) or starts_at
     * - homework.assigned / generic: due_at / event_date / expires_at
     */
    public static function resolveTargetAt(DatabaseNotification $notification): ?Carbon
    {
        $data = is_array($notification->data) ? $notification->data : [];
        $type = (string) ($data['type'] ?? '');

        // 1. Informatique session reminder
        if ($type === 'info_session_reminder' || isset($data['session_date']) || isset($data['session_time'])) {
            return self::parseSessionDateTime(
                $data['session_date'] ?? null,
                $data['session_time'] ?? null,
                $notification->created_at
            );
        }

        // 2. Published school events (past once ends_at has passed, or starts_at if no ends_at)
        if (!empty($data['ends_at'])) {
            return self::safeParse($data['ends_at']);
        }
        if (!empty($data['starts_at'])) {
            return self::safeParse($data['starts_at']);
        }

        // 3. Homework or dated announcements
        foreach (['due_at', 'expires_at', 'event_date', 'session_at'] as $key) {
            if (!empty($data[$key])) {
                $parsed = self::safeParse($data[$key]);
                if ($parsed) {
                    return $parsed;
                }
            }
        }

        return null;
    }

    /**
     * Determine whether a notification's target date/time has already passed.
     */
    public static function isPast(DatabaseNotification $notification, ?Carbon $now = null): bool
    {
        $now = $now ?? now();
        $target = self::resolveTargetAt($notification);

        if (!$target) {
            return false;
        }

        return $target->lt($now);
    }

    /**
     * Determine whether a notification is considered "upcoming" for Dashboard banners:
     * - Must have a target date/time that is >= now (not passed yet).
     */
    public static function isUpcoming(DatabaseNotification $notification, ?Carbon $now = null): bool
    {
        $now = $now ?? now();
        $target = self::resolveTargetAt($notification);

        if (!$target) {
            return false;
        }

        return $target->gte($now);
    }

    /**
     * Parse flexible French/ISO session date & time strings into a Carbon instance.
     * Examples:
     *   session_date: "2026-12-25", "25/12/2026", "25-12-2026"
     *   session_time: "15h30", "15:30", "15h", "9h05"
     */
    public static function parseSessionDateTime(?string $sessionDate, ?string $sessionTime, mixed $fallbackCreatedAt = null): ?Carbon
    {
        $datePart = self::parseDateOnly($sessionDate);
        $timeParts = self::parseTimeOnly($sessionTime);

        if ($datePart && $timeParts) {
            return $datePart->copy()->setTime($timeParts[0], $timeParts[1], 0);
        }

        if ($datePart) {
            // Only date provided -> valid through the end of that day
            return $datePart->copy()->endOfDay();
        }

        if ($timeParts && $fallbackCreatedAt) {
            $base = $fallbackCreatedAt instanceof Carbon
                ? $fallbackCreatedAt->copy()
                : self::safeParse((string) $fallbackCreatedAt);

            if ($base) {
                $candidate = $base->copy()->setTime($timeParts[0], $timeParts[1], 0);
                // If an admin sent "Séance à 09h00" the evening before (e.g. 20:00),
                // assume they meant the next day's 09:00
                if ($candidate->lt($base)) {
                    $candidate->addDay();
                }
                return $candidate;
            }
        }

        return null;
    }

    private static function parseDateOnly(?string $raw): ?Carbon
    {
        if (!$raw) {
            return null;
        }
        $s = trim($raw);
        if ($s === '') {
            return null;
        }

        // ISO: YYYY-MM-DD
        if (preg_match('/^(\d{4})-(\d{2})-(\d{2})/', $s, $m)) {
            return Carbon::createFromDate((int) $m[1], (int) $m[2], (int) $m[3])->startOfDay();
        }

        // FR: DD/MM/YYYY or DD-MM-YYYY
        if (preg_match('/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/', $s, $m)) {
            return Carbon::createFromDate((int) $m[3], (int) $m[2], (int) $m[1])->startOfDay();
        }

        return self::safeParse($s)?->startOfDay();
    }

    /**
     * @return array{0: int, 1: int}|null
     */
    private static function parseTimeOnly(?string $raw): ?array
    {
        if (!$raw) {
            return null;
        }
        $s = trim($raw);
        if (preg_match('/\b([01]?\d|2[0-3])\s*[hH:\.]\s*([0-5]\d)?\b/', $s, $m)) {
            $hour = (int) $m[1];
            $min  = isset($m[2]) && $m[2] !== '' ? (int) $m[2] : 0;
            return [$hour, $min];
        }

        return null;
    }

    private static function safeParse(string $value): ?Carbon
    {
        try {
            return Carbon::parse($value);
        } catch (\Throwable) {
            return null;
        }
    }
}
