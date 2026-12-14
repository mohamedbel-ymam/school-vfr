<?php

namespace App\Contracts;

use App\Services\Sms\SmsSendResult;

interface SmsServiceInterface
{
    /**
     * Send an SMS message to a single recipient phone number.
     *
     * @param  array<string, mixed>  $context
     */
    public function send(string $phone, string $message, array $context = []): SmsSendResult;

    /**
     * Identifier of the active driver (e.g. "log", "webhook", "twilio").
     */
    public function driverName(): string;
}
