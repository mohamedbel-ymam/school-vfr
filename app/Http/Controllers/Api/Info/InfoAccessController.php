<?php

namespace App\Http\Controllers\Api\Info;

use App\Http\Controllers\Controller;
use App\Services\InformatiqueAccess;
use Illuminate\Http\Request;

class InfoAccessController extends Controller
{
    /**
     * Check whether the authenticated user has access to Espace Informatique
     * so the frontend sidebar & route guards can adapt cleanly.
     */
    public function __invoke(Request $request)
    {
        $user = $request->user();
        $role = InformatiqueAccess::roleFor($user);

        return response()->json([
            'allowed'   => $role !== null,
            'role'      => $role, // 'teacher' | 'student' | 'admin_readonly' | null
            'read_only' => $role === 'admin_readonly',
        ]);
    }
}
