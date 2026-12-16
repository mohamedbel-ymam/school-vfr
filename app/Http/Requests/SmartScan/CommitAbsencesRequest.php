<?php

namespace App\Http\Requests\SmartScan;

use Illuminate\Foundation\Http\FormRequest;

class CommitAbsencesRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->isAdminOrSuperAdmin();
    }

    public function rules(): array
    {
        return [
            'degree_id'               => ['required', 'integer', 'exists:degrees,id'],
            'group_id'                => ['nullable', 'integer', 'exists:groups,id'],
            'week_number'             => ['nullable', 'integer', 'min:1', 'max:53'],
            'year'                    => ['nullable', 'integer', 'min:2020', 'max:2035'],
            'records'                 => ['required', 'array', 'min:1', 'max:2000'],
            'records.*.student_id'    => ['required', 'integer', 'exists:users,id'],
            'records.*.session_id'    => ['nullable', 'integer', 'exists:attendance_sessions,id'],
            'records.*.session_date'  => ['nullable', 'date'],
            'records.*.start_time'    => ['nullable', 'string', 'max:10'],
            'records.*.end_time'      => ['nullable', 'string', 'max:10'],
            'records.*.subject_id'    => ['nullable', 'integer', 'exists:subjects,id'],
            'records.*.teacher_id'    => ['nullable', 'integer', 'exists:users,id'],
            'records.*.timetable_id'  => ['nullable', 'integer', 'exists:timetables,id'],
            'records.*.title'         => ['nullable', 'string', 'max:255'],
            'records.*.status'        => ['required', 'string', 'in:present,absent,retard,presence,absence,absence_justifiee,not_marked'],
        ];
    }
}
