<?php

namespace App\Providers;

use App\Contracts\SmsServiceInterface;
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
    }

    public function boot(): void
    {
    }
}
