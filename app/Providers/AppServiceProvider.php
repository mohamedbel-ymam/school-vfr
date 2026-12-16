<?php

namespace App\Providers;

use App\Contracts\SmsServiceInterface;
use App\Services\SmartScan\Contracts\VisionProviderInterface;
use App\Services\SmartScan\Providers\GeminiVisionProvider;
use App\Services\SmartScan\Providers\MockVisionProvider;
use App\Services\Sms\Drivers\LogSmsDriver;
use App\Services\Sms\Drivers\WebhookSmsDriver;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->singleton(SmsServiceInterface::class, function () {
            $driver = strtolower((string) config('services.sms.driver', 'log'));

            return match ($driver) {
                'webhook' => new WebhookSmsDriver(),
                default   => new LogSmsDriver(),
            };
        });

        $this->app->singleton(VisionProviderInterface::class, function () {
            $driver = strtolower((string) config('services.smart_scan.driver', 'gemini'));

            return match ($driver) {
                'mock'  => new MockVisionProvider(),
                default => new GeminiVisionProvider(),
            };
        });
    }

    public function boot(): void
    {
    }
}
