<?php

namespace App\Notifications;

use App\Models\Group;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class InfoSessionReminderNotification extends Notification
{
    use Queueable;

    public function __construct(
        public readonly Group $group,
        public readonly string $messageBody,
        public readonly string $sessionTime,
        public readonly ?string $sessionDate = null,
        public readonly ?int $sentBy = null,
        public readonly array $channelsUsed = ['in_app'],
    ) {
    }

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toArray(object $notifiable): array
    {
        $dateLabel = $this->sessionDate ? "{$this->sessionDate} à {$this->sessionTime}" : $this->sessionTime;

        return [
            'type'             => 'info_session_reminder',
            'title'            => "Séance d'informatique — {$dateLabel}",
            'message'          => $this->messageBody,
            'group_id'         => $this->group->id,
            'group_name'       => $this->group->name,
            'degree_id'        => $this->group->degree_id,
            'degree_name'      => $this->group->degree?->name,
            'session_date'     => $this->sessionDate,
            'session_time'     => $this->sessionTime,
            'session_datetime' => $dateLabel,
            'sent_by'          => $this->sentBy,
            'channels'         => $this->channelsUsed,
        ];
    }
}
