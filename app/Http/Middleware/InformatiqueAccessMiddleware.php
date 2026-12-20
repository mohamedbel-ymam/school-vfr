<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class InformatiqueAccessMiddleware
{
    /**
     * Backward-compatible alias delegating to EnsureInformatiqueAccess with `info_*` scopes.
     */
    public function handle(Request $request, Closure $next, string $scope = 'any'): Response
    {
        $mapped = match ($scope) {
            'teacher' => 'info_teacher',
            'student' => 'info_student',
            default   => 'info_any',
        };

        return app(EnsureInformatiqueAccess::class)->handle($request, $next, $mapped);
    }
}
