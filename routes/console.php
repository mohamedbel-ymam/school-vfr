<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Automatic SMS dispatch for scheduled Informatique sessions (every minute, non-overlapping)
Schedule::command('info-sms:dispatch-due')
    ->everyMinute()
    ->withoutOverlapping();
