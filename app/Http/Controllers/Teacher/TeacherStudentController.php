<?php

namespace App\Http\Controllers\Teacher;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;

class TeacherStudentController extends Controller
{
    public function byDegree(Request $request)
    {
        $request->validate([
            'degree_id' => ['required', 'integer', 'exists:degrees,id'],
        ]);

        $degreeId = (int) $request->degree_id;
        abort_unless($request->user()->canAccessDegree($degreeId), 403, 'Classe non assignée.');

        $students = User::whereHas('roles', fn ($q) => $q->where('name', 'student'))
            ->where('degree_id', $degreeId)
            ->select('id', 'firstname', 'lastname')
            ->orderBy('firstname')
            ->get();

        return response()->json($students);
    }
}
