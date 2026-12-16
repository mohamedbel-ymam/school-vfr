<?php

namespace App\Http\Middleware;

use App\Models\AppSetting;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureElabStudentAccess
{
    /**
     * Block student access to E-Lab endpoints when the Admin has restricted E-Lab
     * (e.g. during dev / preproduction testing). Admins, superadmins, and teachers keep full access.
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (
            $user
            && $user->isStudent()
            && !$user->isAdminOrSuperAdmin()
            && !$user->isTeacher()
            && !AppSetting::isElabStudentAccessEnabled()
        ) {
            return response()->json([
                'message' => "L'accès à l'E-Lab Sciences est temporairement restreint par l'administration.",
                'error'   => 'elab_restricted',
            ], 403);
        }

        return $next($request);
    }
}
