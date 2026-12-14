<?php

namespace App\Services\Sms\Drivers;

use App\Contracts\SmsServiceInterface;
use App\Services\Sms\SmsSendResult;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class LogSmsDriver implements SmsServiceInterface
{
    public function send(string $phone, string $message, array $context = []): SmsSendResult
    {
        $fakeId = 'log_' . Str::uuid()->toString();

        Log::info('[SMS:LOG_DRIVER] Outgoing SMS recorded (no live provider configured)', [
            'provider_message_id' => $fakeId,
            'sender'              => config('services.sms.sender', 'TAKWA'),
            'to'                  => $phone,
            'message'             => $message,
            'context'             => $context,
        ]);

        return new SmsSendResult(
            success: true,
            status: 'logged',
            driver: $this->driverName(),
            providerMessageId: $fakeId,
        );
    }

    public function driverName(): string
    {
        return 'log';
    }
}
