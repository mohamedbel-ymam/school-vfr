<?php

namespace App\Http\Controllers\Api\Teacher;

use App\Http\Controllers\Controller;
use App\Models\AttendanceRecord;
use App\Models\AttendanceSession;
use App\Models\User;
use Illuminate\Http\Request;

class AttendanceTeacherController extends Controller
{
    public function students(Request $request, int $degree)
    {
        abort_unless($request->user()->canAccessDegree($degree), 403, 'Classe non assignée.');

        return User::query()
            ->where(fn ($q) => $q->role('student')->orWhere('role', 'student'))
            ->where('degree_id', $degree)
            ->select([
                'id',
                'firstname',
                'lastname',
                'avatar_status',
                'avatar_url',
            ])
            ->orderBy('lastname')
            ->get();
    }

    public function getOrCreateSession(Request $request)
    {
        $request->validate([
            'degree_id' => ['required', 'integer', 'exists:degrees,id'],
            'date'      => ['nullable', 'date'],
        ]);

        $degreeId = (int) $request->degree_id;
        abort_unless($request->user()->canAccessDegree($degreeId), 403, 'Classe non assignée.');

        $date = $request->input('date', now()->toDateString());

        $session = AttendanceSession::query()->firstOrCreate(
            ['degree_id' => $degreeId, 'session_date' => $date],
            ['teacher_id' => $request->user()->id]
        );

        if ($session->teacher_id === null) {
            $session->update(['teacher_id' => $request->user()->id]);
        }

        $this->authorize('view', $session);

        return response()->json($session);
    }

    public function sessionRecords(AttendanceSession $session)
    {
        $this->authorize('view', $session);

        $records = AttendanceRecord::query()
            ->where('attendance_session_id', $session->id)
            ->with(['student:id,firstname,lastname,avatar_status,avatar_url'])
            ->get();

        return response()->json([
            'session' => $session,
            'records' => $records,
        ]);
    }

    public function roster(Request $request)
    {
        $request->validate([
            'degree_id' => ['required', 'integer', 'exists:degrees,id'],
            'date'      => ['nullable', 'date'],
        ]);

        $degreeId = (int) $request->degree_id;
        $teacher  = $request->user();

        abort_unless($teacher->canAccessDegree($degreeId), 403, 'Classe non assignée.');

        $date = $request->input('date', now()->toDateString());

        $session = AttendanceSession::query()->firstOrCreate(
            ['degree_id' => $degreeId, 'session_date' => $date],
            ['teacher_id' => $teacher->id]
        );

        if ($session->teacher_id === null) {
            $session->update(['teacher_id' => $teacher->id]);
        }

        $this->authorize('view', $session);

        $students = User::query()
            ->where(fn ($q) => $q->role('student')->orWhere('role', 'student'))
            ->where('degree_id', $degreeId)
            ->select([
                'id',
                'firstname',
                'lastname',
                'degree_id',
                'avatar_status',
                'avatar_url',
            ])
            ->orderBy('lastname')
            ->orderBy('firstname')
            ->get();

        $recordsByStudentId = AttendanceRecord::query()
            ->where('attendance_session_id', $session->id)
            ->get()
            ->keyBy('student_id');

        $payloadStudents = $students->map(function ($s) use ($recordsByStudentId) {
            $r = $recordsByStudentId->get($s->id);

            return [
                'id'                => $s->id,
                'full_name'         => $s->full_name,
                'avatar_public_url' => $s->avatar_public_url,
                'status'            => $r?->status ?? 'not_marked',
            ];
        });

        $session->loadMissing('degree:id,name');

        return response()->json([
            'session' => [
                'id'           => $session->id,
                'degree_id'    => $session->degree_id,
                'degree_name'  => $session->degree?->name,
                'session_date' => $session->session_date->toDateString(),
                'teacher_id'   => $session->teacher_id,
            ],
            'students' => $payloadStudents,
        ]);
    }

    public function mark(Request $request)
    {
        $request->validate([
            'session_id' => ['required', 'integer', 'exists:attendance_sessions,id'],
            'student_id' => ['required', 'integer', 'exists:users,id'],
            'status'     => ['required', 'in:presence,absence,absence_justifiee,not_marked'],
        ]);

        $teacher = $request->user();
        $session = AttendanceSession::query()->findOrFail((int) $request->session_id);

        $this->authorize('mark', $session);

        $student = User::query()->findOrFail((int) $request->student_id);
        if (!$student->isStudent() || (int) $student->degree_id !== (int) $session->degree_id) {
            return response()->json(['message' => 'Cet élève n\'appartient pas à la classe de cette séance.'], 422);
        }

        $record = AttendanceRecord::query()->updateOrCreate(
            [
                'attendance_session_id' => $session->id,
                'student_id'            => $student->id,
            ],
            [
                'status'    => $request->status,
                'date'      => $session->session_date,
                'marked_by' => $teacher->id,
                'marked_at' => now(),
            ]
        );

        return response()->json([
            'ok'     => true,
            'record' => $record,
        ]);
    }
}
