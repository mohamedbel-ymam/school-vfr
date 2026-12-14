<?php

namespace App\Services\Notifications;

use App\Contracts\SmsServiceInterface;
use App\Mail\InfoSessionReminderMail;
use App\Models\Group;
use App\Models\InfoSessionEnrollment;
use App\Models\InfoSmsSchedule;
use App\Models\SmsLog;
use App\Models\User;
use App\Notifications\InfoSessionReminderNotification;
use App\Services\Push\WebPushService;
use App\Services\Sms\InfoSessionSmsDispatcher;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;

class SessionNotificationDispatcher
{
    public const CHANNEL_IN_APP_PUSH = 'in_app_push';
    public const CHANNEL_EMAIL       = 'email';
    public const CHANNEL_SMS         = 'sms';

    public function __construct(
        private readonly SmsServiceInterface $sms,
        private readonly WebPushService $webPush,
    ) {
    }

    /**
     * Dispatch a session reminder to all approved students of a group across the admin-selected channels.
     *
     * @param  array<int, string>  $channels  Subset of ['in_app_push', 'email', 'sms']
     * @return array<string, mixed>
     */
    public function dispatchToGroup(
        Group $group,
        string $messageTemplate,
        string $sessionTime,
        ?string $sessionDate = null,
        array $channels = [self::CHANNEL_IN_APP_PUSH],
        bool $includeParents = true,
        bool $smsFallbackOnly = false,
        ?int $triggeredBy = null,
        string $mode = 'manual',
        ?InfoSmsSchedule $schedule = null,
    ): array {
        $group->loadMissing('degree:id,name,slug');

        $selected = array_values(array_unique(array_intersect($channels, [
            self::CHANNEL_IN_APP_PUSH,
            self::CHANNEL_EMAIL,
            self::CHANNEL_SMS,
        ])));

        if (empty($selected)) {
            throw ValidationException::withMessages([
                'channels' => ['Veuillez sélectionner au moins un canal de notification.'],
            ]);
        }

        // Strict verification that session time appears in the final notification text
        $samplePreview = strtr($messageTemplate, [
            '{heure}' => $sessionTime,
            '{date}'  => (string) ($sessionDate ?? ''),
        ]);

        if (!InfoSessionSmsDispatcher::messageContainsTime($samplePreview)) {
            throw ValidationException::withMessages([
                'message' => ["L'heure de la séance doit impérativement être précisée dans le message (ex. 14h30 ou {heure})."],
            ]);
        }

        $pivotStudentIds = $group->students()->pluck('users.id')->all();
        $students = User::query()
            ->with([
                'pushSubscriptions',
                'parentUser:id,firstname,lastname,email',
            ])
            ->where(function ($q) use ($group, $pivotStudentIds) {
                $q->whereIn('id', $pivotStudentIds)
                  ->orWhere('group_id', $group->id);
            })
            ->where('role', 'student')
            ->where('is_approved', true)
            ->orderBy('lastname')
            ->orderBy('firstname')
            ->get();

        // Preload enrollment parent fallback info in 1 query (avoids N+1)
        $enrollmentParentByUserId = InfoSessionEnrollment::query()
            ->whereIn('user_id', $students->pluck('id')->all())
            ->orderByDesc('id')
            ->get(['user_id', 'parent_name', 'parent_email'])
            ->unique('user_id')
            ->keyBy('user_id');

        $summary = [
            'students_count'     => $students->count(),
            'channels'           => $selected,
            'include_parents'    => $includeParents,
            'sms_fallback_only'  => $smsFallbackOnly,
            'sms_driver'         => $this->sms->driverName(),
            'webpush_configured' => $this->webPush->isConfigured(),
            'mail_mailer'        => (string) config('mail.default', 'log'),
            'by_channel'         => [
                'in_app'   => ['sent' => 0, 'failed' => 0, 'skipped' => 0, 'logged' => 0],
                'web_push' => ['sent' => 0, 'failed' => 0, 'skipped' => 0, 'logged' => 0, 'expired_removed' => 0],
                'email'    => ['sent' => 0, 'failed' => 0, 'skipped' => 0, 'logged' => 0],
                'sms'      => ['sent' => 0, 'failed' => 0, 'skipped' => 0, 'logged' => 0],
            ],
        ];

        $whenLabel = $sessionDate ? "{$sessionDate} à {$sessionTime}" : $sessionTime;

        foreach ($students as $student) {
            $body = InfoSessionSmsDispatcher::renderMessage($messageTemplate, $student, $group, $sessionTime, $sessionDate);
            $hasActivePush = $student->pushSubscriptions->isNotEmpty();

            /* -------------------- 1. IN-APP + WEB PUSH -------------------- */
            if (in_array(self::CHANNEL_IN_APP_PUSH, $selected, true)) {
                // 1A. In-App Database Notification
                try {
                    $student->notify(new InfoSessionReminderNotification(
                        group: $group,
                        messageBody: $body,
                        sessionTime: $sessionTime,
                        sessionDate: $sessionDate,
                        sentBy: $triggeredBy,
                        channelsUsed: $selected,
                    ));

                    SmsLog::create([
                        'group_id'          => $group->id,
                        'schedule_id'       => $schedule?->id,
                        'channel'           => SmsLog::CHANNEL_IN_APP,
                        'recipient_user_id' => $student->id,
                        'recipient_type'    => 'student',
                        'recipient_name'    => $student->full_name,
                        'phone'             => $student->phone,
                        'recipient_email'   => $student->email,
                        'session_time'      => $sessionTime,
                        'session_date'      => $sessionDate,
                        'message'           => $body,
                        'driver'            => 'database',
                        'status'            => SmsLog::STATUS_SENT,
                        'mode'              => $mode,
                        'triggered_by'      => $triggeredBy,
                        'sent_at'           => now(),
                    ]);
                    $summary['by_channel']['in_app']['sent']++;
                } catch (\Throwable $e) {
                    SmsLog::create([
                        'group_id'          => $group->id,
                        'schedule_id'       => $schedule?->id,
                        'channel'           => SmsLog::CHANNEL_IN_APP,
                        'recipient_user_id' => $student->id,
                        'recipient_type'    => 'student',
                        'recipient_name'    => $student->full_name,
                        'session_time'      => $sessionTime,
                        'session_date'      => $sessionDate,
                        'message'           => $body,
                        'driver'            => 'database',
                        'status'            => SmsLog::STATUS_FAILED,
                        'error_message'     => $e->getMessage(),
                        'mode'              => $mode,
                        'triggered_by'      => $triggeredBy,
                    ]);
                    $summary['by_channel']['in_app']['failed']++;
                }

                // 1B. Web Push (PWA Service Worker)
                if (!$hasActivePush) {
                    SmsLog::create([
                        'group_id'          => $group->id,
                        'schedule_id'       => $schedule?->id,
                        'channel'           => SmsLog::CHANNEL_WEB_PUSH,
                        'recipient_user_id' => $student->id,
                        'recipient_type'    => 'student',
                        'recipient_name'    => $student->full_name,
                        'session_time'      => $sessionTime,
                        'session_date'      => $sessionDate,
                        'message'           => $body,
                        'driver'            => 'vapid',
                        'status'            => SmsLog::STATUS_SKIPPED,
                        'error_message'     => "Aucun appareil abonné au Web Push pour cet étudiant.",
                        'mode'              => $mode,
                        'triggered_by'      => $triggeredBy,
                    ]);
                    $summary['by_channel']['web_push']['skipped']++;
                } else {
                    $pushPayload = [
                        'title'            => "Séance d'informatique — {$whenLabel}",
                        'body'             => $body,
                        'tag'              => "info-session-{$group->id}",
                        'url'              => '/élève/tableau de bord',
                        'group_id'         => $group->id,
                        'group_name'       => $group->name,
                        'session_date'     => $sessionDate,
                        'session_time'     => $sessionTime,
                        'session_datetime' => $whenLabel,
                    ];

                    $pushDeliveredAny = false;
                    foreach ($student->pushSubscriptions as $subscription) {
                        $res = $this->webPush->send($subscription, $pushPayload);

                        if ($res['expired']) {
                            $summary['by_channel']['web_push']['expired_removed']++;
                        }
                        if ($res['success']) {
                            $pushDeliveredAny = true;
                        }

                        SmsLog::create([
                            'group_id'          => $group->id,
                            'schedule_id'       => $schedule?->id,
                            'channel'           => SmsLog::CHANNEL_WEB_PUSH,
                            'recipient_user_id' => $student->id,
                            'recipient_type'    => 'student',
                            'recipient_name'    => $student->full_name,
                            'session_time'      => $sessionTime,
                            'session_date'      => $sessionDate,
                            'message'           => $body,
                            'driver'            => 'vapid',
                            'status'            => $res['status'],
                            'error_message'     => $res['error'],
                            'metadata'          => [
                                'http_status' => $res['http_status'],
                                'expired'     => $res['expired'],
                            ],
                            'mode'              => $mode,
                            'triggered_by'      => $triggeredBy,
                            'sent_at'           => $res['success'] ? now() : null,
                        ]);

                        $bucket = $res['status'];
                        if (isset($summary['by_channel']['web_push'][$bucket])) {
                            $summary['by_channel']['web_push'][$bucket]++;
                        }
                    }

                    // If every subscription was expired & deleted, treat student as not having active push for SMS fallback
                    if (!$pushDeliveredAny && $student->pushSubscriptions()->count() === 0) {
                        $hasActivePush = false;
                    }
                }
            }

            /* -------------------- 2. E-MAIL (STUDENT + OPTIONAL PARENT) -------------------- */
            if (in_array(self::CHANNEL_EMAIL, $selected, true)) {
                $this->sendEmailAndLog(
                    toEmail: trim((string) ($student->email ?? '')),
                    recipientName: $student->full_name,
                    recipientType: 'student',
                    recipientUserId: $student->id,
                    studentName: $student->full_name,
                    group: $group,
                    sessionTime: $sessionTime,
                    sessionDate: $sessionDate,
                    body: $body,
                    mode: $mode,
                    triggeredBy: $triggeredBy,
                    schedule: $schedule,
                    summary: $summary,
                );

                if ($includeParents) {
                    $enrollFallback = $enrollmentParentByUserId->get($student->id);
                    $parentEmail = trim((string) ($student->parentUser?->email ?? $enrollFallback?->parent_email ?? ''));
                    $parentName = trim((string) ($student->parentUser?->full_name ?? $enrollFallback?->parent_name ?? "Parent de {$student->full_name}"));

                    $this->sendEmailAndLog(
                        toEmail: $parentEmail,
                        recipientName: $parentName ?: "Parent de {$student->full_name}",
                        recipientType: 'parent',
                        recipientUserId: $student->parentUser?->id,
                        studentName: $student->full_name,
                        group: $group,
                        sessionTime: $sessionTime,
                        sessionDate: $sessionDate,
                        body: $body,
                        mode: $mode,
                        triggeredBy: $triggeredBy,
                        schedule: $schedule,
                        summary: $summary,
                    );
                }
            }

            /* -------------------- 3. SMS (FULL GROUP OR FALLBACK-ONLY) -------------------- */
            if (in_array(self::CHANNEL_SMS, $selected, true)) {
                if ($smsFallbackOnly && $hasActivePush) {
                    SmsLog::create([
                        'group_id'          => $group->id,
                        'schedule_id'       => $schedule?->id,
                        'channel'           => SmsLog::CHANNEL_SMS,
                        'recipient_user_id' => $student->id,
                        'recipient_type'    => 'student',
                        'recipient_name'    => $student->full_name,
                        'phone'             => $student->phone,
                        'session_time'      => $sessionTime,
                        'session_date'      => $sessionDate,
                        'message'           => $body,
                        'driver'            => $this->sms->driverName(),
                        'status'            => SmsLog::STATUS_SKIPPED,
                        'error_message'     => "Ignoré : abonnement Web Push actif (mode économie SMS).",
                        'mode'              => $mode,
                        'triggered_by'      => $triggeredBy,
                    ]);
                    $summary['by_channel']['sms']['skipped']++;
                    continue;
                }

                $phone = trim((string) ($student->phone ?? ''));
                if ($phone === '') {
                    SmsLog::create([
                        'group_id'          => $group->id,
                        'schedule_id'       => $schedule?->id,
                        'channel'           => SmsLog::CHANNEL_SMS,
                        'recipient_user_id' => $student->id,
                        'recipient_type'    => 'student',
                        'recipient_name'    => $student->full_name,
                        'phone'             => null,
                        'session_time'      => $sessionTime,
                        'session_date'      => $sessionDate,
                        'message'           => $body,
                        'driver'            => $this->sms->driverName(),
                        'status'            => SmsLog::STATUS_SKIPPED,
                        'error_message'     => "Numéro de téléphone manquant pour l'étudiant.",
                        'mode'              => $mode,
                        'triggered_by'      => $triggeredBy,
                    ]);
                    $summary['by_channel']['sms']['skipped']++;
                    continue;
                }

                $smsResult = $this->sms->send($phone, $body, [
                    'group_id'    => $group->id,
                    'group_name'  => $group->name,
                    'student_id'  => $student->id,
                    'schedule_id' => $schedule?->id,
                    'mode'        => $mode,
                ]);

                SmsLog::create([
                    'group_id'            => $group->id,
                    'schedule_id'         => $schedule?->id,
                    'channel'             => SmsLog::CHANNEL_SMS,
                    'recipient_user_id'   => $student->id,
                    'recipient_type'      => 'student',
                    'recipient_name'      => $student->full_name,
                    'phone'               => $phone,
                    'session_time'        => $sessionTime,
                    'session_date'        => $sessionDate,
                    'message'             => $body,
                    'driver'              => $smsResult->driver,
                    'status'              => $smsResult->status,
                    'provider_message_id' => $smsResult->providerMessageId,
                    'error_message'       => $smsResult->errorMessage,
                    'mode'                => $mode,
                    'triggered_by'        => $triggeredBy,
                    'sent_at'             => $smsResult->success ? now() : null,
                ]);

                $bucket = $smsResult->status;
                if (isset($summary['by_channel']['sms'][$bucket])) {
                    $summary['by_channel']['sms'][$bucket]++;
                }
            }
        }

        // Legacy top-level SMS fields kept for backward compatibility
        $summary['total']   = $students->count();
        $summary['sent']    = $summary['by_channel']['sms']['sent'];
        $summary['logged']  = $summary['by_channel']['sms']['logged'];
        $summary['skipped'] = $summary['by_channel']['sms']['skipped'];
        $summary['failed']  = $summary['by_channel']['sms']['failed'];
        $summary['driver']  = $this->sms->driverName();

        return $summary;
    }

    private function sendEmailAndLog(
        string $toEmail,
        string $recipientName,
        string $recipientType,
        ?int $recipientUserId,
        string $studentName,
        Group $group,
        string $sessionTime,
        ?string $sessionDate,
        string $body,
        string $mode,
        ?int $triggeredBy,
        ?InfoSmsSchedule $schedule,
        array &$summary,
    ): void {
        $mailer = (string) config('mail.default', 'log');

        if ($toEmail === '' || !filter_var($toEmail, FILTER_VALIDATE_EMAIL)) {
            SmsLog::create([
                'group_id'          => $group->id,
                'schedule_id'       => $schedule?->id,
                'channel'           => SmsLog::CHANNEL_EMAIL,
                'recipient_user_id' => $recipientUserId,
                'recipient_type'    => $recipientType,
                'recipient_name'    => $recipientName,
                'recipient_email'   => $toEmail ?: null,
                'session_time'      => $sessionTime,
                'session_date'      => $sessionDate,
                'message'           => $body,
                'driver'            => $mailer,
                'status'            => SmsLog::STATUS_SKIPPED,
                'error_message'     => "Adresse e-mail manquante ou invalide ({$recipientType}).",
                'mode'              => $mode,
                'triggered_by'      => $triggeredBy,
            ]);
            $summary['by_channel']['email']['skipped']++;
            return;
        }

        try {
            Mail::to($toEmail)->send(new InfoSessionReminderMail(
                recipientName: $recipientName,
                recipientType: $recipientType,
                studentName: $studentName,
                groupName: $group->name,
                degreeName: $group->degree?->name,
                sessionTime: $sessionTime,
                sessionDate: $sessionDate,
                messageBody: $body,
            ));

            $status = $mailer === 'log' ? SmsLog::STATUS_LOGGED : SmsLog::STATUS_SENT;

            SmsLog::create([
                'group_id'          => $group->id,
                'schedule_id'       => $schedule?->id,
                'channel'           => SmsLog::CHANNEL_EMAIL,
                'recipient_user_id' => $recipientUserId,
                'recipient_type'    => $recipientType,
                'recipient_name'    => $recipientName,
                'recipient_email'   => $toEmail,
                'session_time'      => $sessionTime,
                'session_date'      => $sessionDate,
                'message'           => $body,
                'driver'            => $mailer,
                'status'            => $status,
                'mode'              => $mode,
                'triggered_by'      => $triggeredBy,
                'sent_at'           => now(),
            ]);
            $summary['by_channel']['email'][$status]++;
        } catch (\Throwable $e) {
            SmsLog::create([
                'group_id'          => $group->id,
                'schedule_id'       => $schedule?->id,
                'channel'           => SmsLog::CHANNEL_EMAIL,
                'recipient_user_id' => $recipientUserId,
                'recipient_type'    => $recipientType,
                'recipient_name'    => $recipientName,
                'recipient_email'   => $toEmail,
                'session_time'      => $sessionTime,
                'session_date'      => $sessionDate,
                'message'           => $body,
                'driver'            => $mailer,
                'status'            => SmsLog::STATUS_FAILED,
                'error_message'     => mb_substr($e->getMessage(), 0, 400),
                'mode'              => $mode,
                'triggered_by'      => $triggeredBy,
            ]);
            $summary['by_channel']['email']['failed']++;
        }
    }
}
