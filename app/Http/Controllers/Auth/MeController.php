<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Services\InformatiqueAccess;
use Illuminate\Http\Request;

class MeController extends Controller
{
    public function __invoke(Request $request)
    {
        $user = $request->user()->load([
            'degree:id,slug,name',
            'subject:id,name,code',
        ]);

        $roles = method_exists($user, 'getRoleNames')
            ? $user->getRoleNames()->values()->all()
            : array_values(array_filter([$user->role]));

        $infoRole = InformatiqueAccess::roleFor($user);
        $canAccessInfo = $infoRole !== null;

        $userData = array_merge($user->toArray(), [
            'can_access_informatique' => $canAccessInfo,
            'informatique_role'       => $infoRole,
        ]);

        return response()->json([
            'data' => array_merge($userData, [
                'roles'                   => $roles,
                'role'                    => $roles[0] ?? ($user->role ?? null),
                'can_access_informatique' => $canAccessInfo,
                'informatique_role'       => $infoRole,
                'user'                    => $userData,
            ]),
        ]);
    }
}
