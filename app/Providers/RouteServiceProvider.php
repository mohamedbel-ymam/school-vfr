<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Foundation\Support\Providers\RouteServiceProvider as ServiceProvider;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Route;

class RouteServiceProvider extends ServiceProvider
{
    public const HOME = '/';

    public function boot(): void
    {
        $this->configureRateLimiting();

        $this->routes(function () {
            Route::middleware('api')
                ->prefix('api')
                ->group(base_path('routes/api.php'));

            Route::middleware('web')
                ->group(base_path('routes/web.php'));
        });
    }

    protected function configureRateLimiting(): void
    {
        // LOGIN (anti brute-force): 5/min per IP+identifier AND 20/min per IP
        RateLimiter::for('auth-login', function (Request $request) {
            $identifier = mb_strtolower(trim((string) (
                $request->input('login')
                ?? $request->input('email')
                ?? $request->input('phone')
                ?? ''
            )));

            return [
                Limit::perMinute(5)->by($request->ip() . '|' . $identifier),
                Limit::perMinute(20)->by('login-ip:' . $request->ip()),
            ];
        });

        // SENSITIVE AUTH ACTIONS (password change, etc.): 5/min per user/IP
        RateLimiter::for('auth-sensitive', function (Request $request) {
            $key = $request->user()?->id
                ? 'sensitive-user:' . $request->user()->id
                : 'sensitive-ip:' . $request->ip();

            return Limit::perMinute(5)->by($key);
        });

        // PUBLIC READ: 60/min per IP
        RateLimiter::for('public-read', function (Request $request) {
            return Limit::perMinute(60)->by($request->ip());
        });

        // PUBLIC WRITE: 20/min per IP
        RateLimiter::for('public-write', function (Request $request) {
            return Limit::perMinute(20)->by($request->ip());
        });

        // AUTHENTICATED API: 120/min per user (fallback IP)
        RateLimiter::for('api-auth', function (Request $request) {
            $key = $request->user()?->id
                ? 'user:' . $request->user()->id
                : 'ip:' . $request->ip();

            return Limit::perMinute(120)->by($key);
        });

        // INFO SESSIONS 60s ROLLING CODE (anti brute-force)
        RateLimiter::for('info-code-verify', function (Request $request) {
            return Limit::perMinute(10)->by('info-verify:' . $request->ip());
        });

        RateLimiter::for('info-code-submit', function (Request $request) {
            return Limit::perMinute(6)->by('info-submit:' . $request->ip());
        });

        // SMART SCAN (Vision API quota protection): 20/5min per user
        RateLimiter::for('smart-scan', function (Request $request) {
            $key = $request->user()?->id
                ? 'smart-scan-user:' . $request->user()->id
                : 'smart-scan-ip:' . $request->ip();

            return Limit::perMinutes(5, 20)->by($key);
        });
    }
}
