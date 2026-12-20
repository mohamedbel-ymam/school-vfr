<?php

namespace App\Http\Middleware;

use App\Services\InformatiqueAccess;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureInformatiqueAccess
{
    /**
     * Strict access gate for BOTH "Espace Informatique" and "Académie Pratique & Gamifiée".
     *
     * Allowed users ONLY:
     * - Informatique students (`is_approved = true` && `has_informatique_access = true`)
     * - Informatique teachers (`has_informatique_access = true` || assigned to Informatique subject)
     * - Admins / SuperAdmins
     *
     * Every other student and every other teacher (Math, Physics, etc.) receives 403 Forbidden.
     *
     * Supported scopes:
     * - `any` (default): any authorized Informatique user (teacher, student, admin)
     * - `academy_teacher`: Informatique teacher OR Admin/SuperAdmin (full read+write)
     * - `academy_student`: Informatique student ONLY
     * - `info_any`: Espace Informatique shared read (Admin is read-only)
     * - `info_teacher`: Espace Informatique teacher endpoints (Admin is GET read-only)
     * - `info_student`: Espace Informatique student submission endpoints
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
                'message' => "Accès refusé : cet espace est strictement réservé aux élèves inscrits en Informatique, au professeur d'Informatique et à l'administration.",
                'code'    => $user->isStudent() ? 'not_enrolled_informatique' : 'informatique_access_denied',
            ], 403);
        }

        // Academy teacher / admin routes (full read & write for Info Teacher + Admin)
        if ($scope === 'academy_teacher') {
            if (!in_array($role, ['teacher', 'admin_readonly'], true)) {
                return response()->json([
                    'message' => "Accès réservé au professeur d'Informatique et à l'administration.",
                    'code'    => 'informatique_teacher_only',
                ], 403);
            }
            return $next($request);
        }

        // Academy student routes (strictly Informatique students)
        if ($scope === 'academy_student') {
            if ($role !== 'student') {
                return response()->json([
                    'message' => "Accès réservé aux élèves inscrits en Informatique.",
                    'code'    => 'informatique_student_only',
                ], 403);
            }
            return $next($request);
        }

        // Espace Informatique scoped rules (Admin gets read-only oversight on info_* routes)
        if (in_array($scope, ['info_any', 'info_teacher', 'info_student', 'teacher', 'student'], true)) {
            $isReadMethod = in_array(strtoupper($request->method()), ['GET', 'HEAD', 'OPTIONS'], true);

            if ($role === 'admin_readonly') {
                if (!$isReadMethod) {
                    return response()->json([
                        'message' => "Accès administrateur en lecture seule uniquement dans l'Espace Informatique.",
                    ], 403);
                }
                return $next($request);
            }

            if (in_array($scope, ['info_teacher', 'teacher'], true) && $role !== 'teacher') {
                return response()->json([
                    'message' => "Espace réservé aux enseignants d'Informatique.",
                ], 403);
            }

            if (in_array($scope, ['info_student', 'student'], true) && $role !== 'student') {
                return response()->json([
                    'message' => "Action réservée aux élèves inscrits en Informatique.",
                ], 403);
            }
        }

        return $next($request);
    }
}
