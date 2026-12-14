<?php

namespace App\Jobs;

use App\Models\InfoSmsSchedule;
use App\Services\Sms\InfoSessionSmsDispatcher;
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

    public function handle(InfoSessionSmsDispatcher $dispatcher): void
    {
        $schedule = InfoSmsSchedule::with('group.degree')->find($this->scheduleId);
        if (!$schedule || !$schedule->group) {
            return;
        }

        if ($schedule->status === InfoSmsSchedule::STATUS_SENT || $schedule->status === InfoSmsSchedule::STATUS_CANCELLED) {
            return;
        }

        try {
            $summary = $dispatcher->sendToGroup(
                group: $schedule->group,
                messageTemplate: $schedule->message_template,
                sessionTime: $schedule->session_time,
                sessionDate: optional($schedule->session_date)->format('d/m/Y'),
                triggeredBy: $schedule->created_by,
                mode: 'automatic',
                schedule: $schedule,
            );

            $allFailed = $summary['total'] > 0 && $summary['failed'] === $summary['total'];

            $schedule->update([
                'status'     => $allFailed ? InfoSmsSchedule::STATUS_FAILED : InfoSmsSchedule::STATUS_SENT,
                'sent_at'    => now(),
                'last_error' => $allFailed ? 'Tous les envois SMS ont échoué. Consultez sms_logs.' : null,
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
