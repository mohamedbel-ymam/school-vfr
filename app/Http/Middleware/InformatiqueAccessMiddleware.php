<?php

namespace App\Http\Middleware;

use App\Services\InformatiqueAccess;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class InformatiqueAccessMiddleware
{
    /**
     * Enforce strict access isolation for Espace Informatique:
     * - Informatique teachers: full access to teacher & shared endpoints
     * - Students in Informatique classes: access to student & shared endpoints
     * - Admins: strictly READ-ONLY oversight (GET/HEAD only)
     * - Other teachers, non-Informatique students, parents, boursiers: ZERO access (403)
     */
    public function handle(Request $request, Closure $next, string $scope = 'any'): Response
    {
        $user = $request->user();
        if (!$user) {
            return response()->json(['message' => 'Non authentifié.'], 401);
        }

        $role = InformatiqueAccess::roleFor($user);
        if ($role === null) {
            return response()->json([
                'message' => "Accès refusé : l'Espace Informatique est réservé aux enseignants d'Informatique et aux élèves inscrits dans une classe d'Informatique.",
            ], 403);
        }

        $isReadMethod = in_array(strtoupper($request->method()), ['GET', 'HEAD', 'OPTIONS'], true);

        // Admins are strictly read-only everywhere inside Espace Informatique
        if ($role === 'admin_readonly') {
            if (!$isReadMethod) {
                return response()->json([
                    'message' => "Accès administrateur en lecture seule uniquement dans l'Espace Informatique.",
                ], 403);
            }
            return $next($request);
        }

        if ($scope === 'teacher' && $role !== 'teacher') {
            return response()->json([
                'message' => "Espace réservé aux enseignants d'Informatique.",
            ], 403);
        }

        if ($scope === 'student' && $role !== 'student') {
            return response()->json([
                'message' => "Action réservée aux élèves inscrits en Informatique.",
            ], 403);
        }

        return $next($request);
    }
}
