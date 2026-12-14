<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class InfoSessionReminderMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public readonly string $recipientName,
        public readonly string $recipientType, // student | parent
        public readonly string $studentName,
        public readonly string $groupName,
        public readonly ?string $degreeName,
        public readonly string $sessionTime,
        public readonly ?string $sessionDate,
        public readonly string $messageBody,
    ) {
    }

    public function envelope(): Envelope
    {
        $when = $this->sessionDate ? "{$this->sessionDate} à {$this->sessionTime}" : $this->sessionTime;

        return new Envelope(
            subject: "[Takwa] Rappel Séance d'Informatique — {$when}",
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.info_session_reminder',
        );
    }
}
