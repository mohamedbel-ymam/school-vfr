<?php

namespace App\Services\Sms;

use App\Contracts\SmsServiceInterface;
use App\Models\Group;
use App\Models\InfoSmsSchedule;
use App\Models\SmsLog;
use App\Models\User;
use Illuminate\Validation\ValidationException;

class InfoSessionSmsDispatcher
{
    public function __construct(private readonly SmsServiceInterface $sms)
    {
    }

    /**
     * Check whether a message explicitly specifies a session time (e.g. 14:30, 14h30, 9h, 09:00).
     */
    public static function messageContainsTime(string $message): bool
    {
        return (bool) preg_match('/\b([01]?\d|2[0-3])\s*([hH:])\s*([0-5]\d)?\b/u', $message);
    }

    /**
     * Build the final SMS body for a recipient by substituting supported placeholders.
     */
    public static function renderMessage(string $template, User $student, Group $group, ?string $sessionTime = null, ?string $sessionDate = null): string
    {
        $replacements = [
            '{nom}'      => trim("{$student->firstname} {$student->lastname}"),
            '{prenom}'   => (string) $student->firstname,
            '{groupe}'   => (string) $group->name,
            '{niveau}'   => (string) ($group->degree?->name ?? ''),
            '{heure}'    => (string) ($sessionTime ?? ''),
            '{date}'     => (string) ($sessionDate ?? ''),
        ];

        return trim(strtr($template, $replacements));
    }

    /**
     * Dispatch SMS to all approved students in the given group and record full audit logs in `sms_logs`.
     *
     * @return array{total:int, sent:int, logged:int, failed:int, skipped:int, driver:string, logs:array<int, SmsLog>}
     */
    public function sendToGroup(
        Group $group,
        string $messageTemplate,
        ?string $sessionTime = null,
        ?string $sessionDate = null,
        ?int $triggeredBy = null,
        string $mode = 'manual',
        ?InfoSmsSchedule $schedule = null,
    ): array {
        $group->loadMissing('degree:id,name,slug');

        // Ensure time is explicitly present either via sessionTime or inside the message
        $samplePreview = strtr($messageTemplate, [
            '{heure}' => (string) ($sessionTime ?? ''),
            '{date}'  => (string) ($sessionDate ?? ''),
        ]);

        if (!self::messageContainsTime($samplePreview)) {
            throw ValidationException::withMessages([
                'message' => ["L'heure de la séance doit impérativement être précisée dans le message SMS (ex. 14h30 ou 14:30)."],
            ]);
        }

        // Collect all approved students belonging to this group (via pivot OR users.group_id)
        $pivotStudentIds = $group->students()->pluck('users.id')->all();
        $students = User::query()
            ->where(function ($q) use ($group, $pivotStudentIds) {
                $q->whereIn('id', $pivotStudentIds)
                  ->orWhere('group_id', $group->id);
            })
            ->where('role', 'student')
            ->where('is_approved', true)
            ->orderBy('lastname')
            ->orderBy('firstname')
            ->get();

        $summary = [
            'total'   => $students->count(),
            'sent'    => 0,
            'logged'  => 0,
            'failed'  => 0,
            'skipped' => 0,
            'driver'  => $this->sms->driverName(),
            'logs'    => [],
        ];

        foreach ($students as $student) {
            $body = self::renderMessage($messageTemplate, $student, $group, $sessionTime, $sessionDate);
            $phone = trim((string) ($student->phone ?? ''));

            if ($phone === '') {
                $log = SmsLog::create([
                    'group_id'          => $group->id,
                    'schedule_id'       => $schedule?->id,
                    'recipient_user_id' => $student->id,
                    'recipient_name'    => $student->full_name,
                    'phone'             => null,
                    'session_time'      => $sessionTime,
                    'message'           => $body,
                    'driver'            => $this->sms->driverName(),
                    'status'            => SmsLog::STATUS_SKIPPED,
                    'error_message'     => "Numéro de téléphone manquant pour l'étudiant.",
                    'mode'              => $mode,
                    'triggered_by'      => $triggeredBy,
                    'sent_at'           => null,
                ]);
                $summary['skipped']++;
                $summary['logs'][] = $log;
                continue;
            }

            $result = $this->sms->send($phone, $body, [
                'group_id'    => $group->id,
                'group_name'  => $group->name,
                'student_id'  => $student->id,
                'schedule_id' => $schedule?->id,
                'mode'        => $mode,
            ]);

            $log = SmsLog::create([
                'group_id'            => $group->id,
                'schedule_id'         => $schedule?->id,
                'recipient_user_id'   => $student->id,
                'recipient_name'      => $student->full_name,
                'phone'               => $phone,
                'session_time'        => $sessionTime,
                'message'             => $body,
                'driver'              => $result->driver,
                'status'              => $result->status,
                'provider_message_id' => $result->providerMessageId,
                'error_message'       => $result->errorMessage,
                'mode'                => $mode,
                'triggered_by'        => $triggeredBy,
                'sent_at'             => $result->success ? now() : null,
            ]);

            if ($result->status === SmsLog::STATUS_SENT) {
                $summary['sent']++;
            } elseif ($result->status === SmsLog::STATUS_LOGGED) {
                $summary['logged']++;
            } else {
                $summary['failed']++;
            }

            $summary['logs'][] = $log;
        }

        return $summary;
    }
}
