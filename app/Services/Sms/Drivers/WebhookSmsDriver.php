<?php

namespace App\Services\Sms\Drivers;

use App\Contracts\SmsServiceInterface;
use App\Services\Sms\SmsSendResult;
use Illuminate\Support\Facades\Http;

/**
 * Generic HTTP/Webhook SMS driver — pluggable with any REST SMS gateway
 * (Twilio proxy, Vonage, Infobip, local Moroccan SMS gateway, etc.) via .env.
 */
class WebhookSmsDriver implements SmsServiceInterface
{
    public function send(string $phone, string $message, array $context = []): SmsSendResult
    {
        $url = (string) config('services.sms.webhook.url', '');
        if ($url === '') {
            return new SmsSendResult(
                success: false,
                status: 'failed',
                driver: $this->driverName(),
                errorMessage: 'SMS_WEBHOOK_URL is not configured.',
            );
        }

        try {
            $req = Http::timeout((int) config('services.sms.webhook.timeout', 10))
                ->acceptJson();

            $token = (string) config('services.sms.webhook.token', '');
            if ($token !== '') {
                $req = $req->withToken($token);
            }

            $response = $req->post($url, [
                'sender'  => config('services.sms.sender', 'TAKWA'),
                'to'      => $phone,
                'message' => $message,
                'context' => $context,
            ]);

            if ($response->successful()) {
                return new SmsSendResult(
                    success: true,
                    status: 'sent',
                    driver: $this->driverName(),
                    providerMessageId: (string) ($response->json('id') ?? $response->json('message_id') ?? ''),
                );
            }

            return new SmsSendResult(
                success: false,
                status: 'failed',
                driver: $this->driverName(),
                errorMessage: 'HTTP ' . $response->status() . ': ' . mb_substr($response->body(), 0, 250),
            );
        } catch (\Throwable $e) {
            return new SmsSendResult(
                success: false,
                status: 'failed',
                driver: $this->driverName(),
                errorMessage: $e->getMessage(),
            );
        }
    }

    public function driverName(): string
    {
        return 'webhook';
    }
}
