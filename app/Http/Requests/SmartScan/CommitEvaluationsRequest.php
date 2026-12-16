<?php

namespace App\Http\Requests\SmartScan;

use Illuminate\Foundation\Http\FormRequest;

class CommitEvaluationsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->isAdminOrSuperAdmin();
    }

    public function rules(): array
    {
        return [
            'degree_id'         => ['required', 'integer', 'exists:degrees,id'],
            'rater_role'        => ['required', 'string', 'in:teacher,admin'],
            'teacher_id'        => ['nullable', 'required_if:rater_role,teacher', 'integer', 'exists:users,id'],
            'term'              => ['required', 'string', 'max:10'],
            'rated_at'          => ['nullable', 'date'],
            'rows'              => ['required', 'array', 'min:1', 'max:500'],
            'rows.*.student_id' => ['required', 'integer', 'exists:users,id'],
            'rows.*.stars'      => ['required', 'integer', 'min:1', 'max:5'],
            'rows.*.comment'    => ['nullable', 'string', 'max:2000'],
            'rows.*.skip'       => ['nullable', 'boolean'],
        ];
    }
}
