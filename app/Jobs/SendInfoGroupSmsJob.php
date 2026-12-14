<?php

namespace App\Jobs;

use App\Models\InfoSmsSchedule;
use App\Services\Notifications\SessionNotificationDispatcher;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;

class SendInfoGroupSmsJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;

    public function __construct(public readonly int $scheduleId)
    {
    }

    public function handle(SessionNotificationDispatcher $dispatcher): void
    {
        $schedule = InfoSmsSchedule::with('group.degree')->find($this->scheduleId);
        if (!$schedule || !$schedule->group) {
            return;
        }

        if ($schedule->status === InfoSmsSchedule::STATUS_SENT || $schedule->status === InfoSmsSchedule::STATUS_CANCELLED) {
            return;
        }

        try {
            $channels = is_array($schedule->channels) && !empty($schedule->channels)
                ? $schedule->channels
                : [SessionNotificationDispatcher::CHANNEL_SMS];

            $summary = $dispatcher->dispatchToGroup(
                group: $schedule->group,
                messageTemplate: $schedule->message_template,
                sessionTime: $schedule->session_time,
                sessionDate: optional($schedule->session_date)->format('d/m/Y'),
                channels: $channels,
                includeParents: (bool) ($schedule->include_parents ?? true),
                smsFallbackOnly: (bool) ($schedule->sms_fallback_only ?? false),
                triggeredBy: $schedule->created_by,
                mode: 'automatic',
                schedule: $schedule,
            );

            $totalSentOrLogged = 0;
            $totalFailed = 0;
            foreach ($summary['by_channel'] as $stats) {
                $totalSentOrLogged += ($stats['sent'] ?? 0) + ($stats['logged'] ?? 0);
                $totalFailed += ($stats['failed'] ?? 0);
            }

            $allFailed = $summary['students_count'] > 0 && $totalSentOrLogged === 0 && $totalFailed > 0;

            $schedule->update([
                'status'     => $allFailed ? InfoSmsSchedule::STATUS_FAILED : InfoSmsSchedule::STATUS_SENT,
                'sent_at'    => now(),
                'last_error' => $allFailed ? 'Tous les envois multi-canal ont échoué. Consultez les logs.' : null,
            ]);
        } catch (\Throwable $e) {
            $schedule->update([
                'status'     => InfoSmsSchedule::STATUS_FAILED,
                'last_error' => $e->getMessage(),
            ]);

            throw $e;
        }
    }
}
