<?php

$envOrigins = array_values(array_filter(array_map(
    'trim',
    explode(',', (string) env('CORS_ALLOWED_ORIGINS', ''))
)));

$defaultOrigins = [
    'https://school-vfr.onrender.com',
    'https://www.school-vfr.onrender.com',
];

if (env('APP_ENV', 'production') !== 'production') {
    $defaultOrigins = array_merge($defaultOrigins, [
        'http://localhost:3000',
        'http://127.0.0.1:3000',
        'http://localhost:5173',
        'http://127.0.0.1:5173',
    ]);
}

if ($frontendUrl = env('FRONTEND_URL')) {
    $defaultOrigins[] = rtrim($frontendUrl, '/');
}

return [

    'paths' => [
        'api/*',
        'sanctum/csrf-cookie',
    ],

    'allowed_methods' => ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],

    'allowed_origins' => !empty($envOrigins)
        ? $envOrigins
        : array_values(array_unique($defaultOrigins)),

    'allowed_origins_patterns' => [],

    'allowed_headers' => [
        'Accept',
        'Authorization',
        'Content-Type',
        'Origin',
        'X-Requested-With',
        'X-XSRF-TOKEN',
        'X-CSRF-TOKEN',
        'X-Attempt-Token',
    ],

    'exposed_headers' => [],

    'max_age' => 3600,

    'supports_credentials' => true,
];
