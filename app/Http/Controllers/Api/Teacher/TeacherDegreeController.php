<?php

namespace App\Http\Controllers\Api\Teacher;

use App\Http\Controllers\Controller;
use App\Models\Degree;
use Illuminate\Http\Request;

class TeacherDegreeController extends Controller
{
    public function __invoke(Request $request)
    {
        $user = $request->user();
        $query = Degree::query()->select('id', 'name', 'slug')->orderBy('name');

        if (!$user->isAdminOrSuperAdmin()) {
            $assignedIds = $user->assignedDegreeIds();
            $query->whereIn('id', $assignedIds);
        }

        return response()->json([
            'data' => \App\Http\Resources\DegreeResource::collection($query->get())->resolve(),
        ]);
    }
}
