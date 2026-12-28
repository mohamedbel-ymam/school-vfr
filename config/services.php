<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'token' => env('POSTMARK_TOKEN'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'resend' => [
        'key' => env('RESEND_KEY'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'sms' => [
        'driver' => env('SMS_DRIVER', 'log'), // log | webhook | null
        'sender' => env('SMS_SENDER', 'TAKWA'),
        'webhook' => [
            'url'     => env('SMS_WEBHOOK_URL'),
            'token'   => env('SMS_WEBHOOK_TOKEN'),
            'timeout' => (int) env('SMS_WEBHOOK_TIMEOUT', 10),
        ],
    ],

    'info_sessions' => [
        'code_ttl_seconds'   => (int) env('INFO_CODE_TTL_SECONDS', 60),
        'code_grace_seconds' => (int) env('INFO_CODE_GRACE_SECONDS', 5),
        'group_max_capacity' => (int) env('INFO_GROUP_MAX_CAPACITY', 12),
        'cron_token'         => env('INFO_SMS_CRON_TOKEN'),
    ],

    'webpush' => [
        'public_key'  => env('VAPID_PUBLIC_KEY'),
        'private_key' => env('VAPID_PRIVATE_KEY'),
        'subject'     => env('VAPID_SUBJECT', 'mailto:no-reply@takwa.com'),
        'timeout'     => (int) env('WEBPUSH_TIMEOUT', 8),
        'ttl'         => (int) env('WEBPUSH_TTL', 86400),
    ],

    'elab' => [
        'student_access_default' => filter_var(env('ELAB_STUDENT_ACCESS_DEFAULT', true), FILTER_VALIDATE_BOOL),
    ],

    'smart_scan' => [
        'driver'  => env('SMART_SCAN_DRIVER', 'gemini'), // gemini | mock
        'timeout' => (int) env('SMART_SCAN_TIMEOUT', 45),
        'max_mb'  => (int) env('SMART_SCAN_MAX_MB', 12),
        'gemini'  => [
            'api_key'  => env('GEMINI_API_KEY'),
            'model'    => env('GEMINI_MODEL', 'gemini-2.5-flash'),
            'base_url' => env('GEMINI_BASE_URL', 'https://generativelanguage.googleapis.com/v1beta'),
        ],
    ],

    'piston' => [
        'url'                => env('PISTON_API_URL', 'https://emkc.org/api/v2/piston'),
        'api_key'            => env('PISTON_API_KEY'),
        'timeout'            => (int) env('PISTON_TIMEOUT', 12),
        'compile_timeout_ms' => (int) env('PISTON_COMPILE_TIMEOUT_MS', 10000),
        'run_timeout_ms'     => (int) env('PISTON_RUN_TIMEOUT_MS', 5000),
    ],

    'student_deploy' => [
        'domain'         => env('STUDENT_PROJECTS_DOMAIN', 'takwa-projets.com'),
        'scheme'         => env('STUDENT_PROJECTS_SCHEME', 'https'),
        'sites_root'     => env('STUDENT_SITES_ROOT', storage_path('app/student-deployments/live')),
        'showcase_dir'   => env('STUDENT_SHOWCASE_DIR', ''),
        'flask_driver'   => env('STUDENT_DEPLOY_FLASK_DRIVER', 'mock'), // mock | docker
        'ctl_script'     => env('STUDENT_DEPLOY_CTL_SCRIPT', '/usr/local/bin/takwa-student-deploy-ctl'),
        'flask_port_min' => (int) env('STUDENT_FLASK_PORT_MIN', 20001),
        'flask_port_max' => (int) env('STUDENT_FLASK_PORT_MAX', 20250),
        'max_static_mb'  => (int) env('STUDENT_DEPLOY_MAX_STATIC_MB', 10),
        'max_flask_mb'   => (int) env('STUDENT_DEPLOY_MAX_FLASK_MB', 15),
        'max_files'      => (int) env('STUDENT_DEPLOY_MAX_FILES', 100),
    ],

];
