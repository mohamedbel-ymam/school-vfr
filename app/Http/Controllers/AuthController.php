<?php

namespace App\Http\Controllers;

use App\Services\InformatiqueAccess;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class AuthController extends Controller
{
    public function login(Request $request)
    {
        $rawLogin = $request->input('login') ?? $request->input('email') ?? $request->input('phone');
        if ($rawLogin !== null) {
            $request->merge(['login' => trim((string) $rawLogin)]);
        }

        $request->validate([
            'login'    => ['required', 'string', 'max:190'],
            'password' => ['required', 'string', 'max:190'],
        ]);

        $login = $request->string('login')->toString();

        $field = filter_var($login, FILTER_VALIDATE_EMAIL)
            ? 'email'
            : 'phone';

        if (! Auth::guard('web')->attempt([
            $field     => $login,
            'password' => $request->input('password'),
        ])) {
            return response()->json([
                'message' => 'Identifiants invalides',
            ], 401);
        }

        $authenticated = Auth::guard('web')->user();
        if ($authenticated && ($authenticated->is_approved === false || $authenticated->approval_status === 'pending' || $authenticated->approval_status === 'rejected')) {
            $status = $authenticated->approval_status;
            Auth::guard('web')->logout();
            if ($request->hasSession()) {
                $request->session()->invalidate();
                $request->session()->regenerateToken();
            }

            return response()->json([
                'message' => $status === 'rejected'
                    ? "Votre demande d'inscription a été refusée par l'administration."
                    : "Votre compte est en attente de validation par l'administration.",
                'error'   => 'account_not_approved',
            ], 403);
        }

        if ($request->hasSession()) {
            $request->session()->regenerate();
        }

        $user = Auth::guard('web')->user()->load([
            'degree:id,slug,name',
            'subject:id,name,code',
        ]);

        $infoRole = InformatiqueAccess::roleFor($user);

        return response()->json([
            'data' => array_merge($user->toArray(), [
                'can_access_informatique' => $infoRole !== null,
                'informatique_role'       => $infoRole,
            ]),
        ]);
    }

    public function logout(Request $request)
    {
        Auth::guard('web')->logout();

        if ($request->hasSession()) {
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return response()->json(['message' => 'Déconnecté avec succès']);
    }
}
