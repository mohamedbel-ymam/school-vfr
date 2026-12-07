<?php

namespace App\Http\Controllers;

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

        if (! Auth::attempt([
            $field     => $login,
            'password' => $request->input('password'),
        ])) {
            return response()->json([
                'message' => 'Identifiants invalides',
            ], 401);
        }

        if ($request->hasSession()) {
            $request->session()->regenerate();
        }

        $user = Auth::user()->load([
            'degree:id,slug,name',
            'subject:id,name,code',
        ]);

        return response()->json([
            'data' => $user,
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
