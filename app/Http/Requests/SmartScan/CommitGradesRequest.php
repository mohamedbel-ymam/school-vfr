<?php

namespace App\Http\Requests\SmartScan;

use Illuminate\Foundation\Http\FormRequest;

class CommitGradesRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->isAdminOrSuperAdmin();
    }

    public function rules(): array
    {
        return [
            'degree_id'         => ['required', 'integer', 'exists:degrees,id'],
            'subject_id'        => ['required', 'integer', 'exists:subjects,id'],
            'teacher_id'        => ['nullable', 'integer', 'exists:users,id'],
            'term'              => ['required', 'string', 'max:10'],
            'exam_type'         => ['required', 'string', 'max:20'],
            'title'             => ['nullable', 'string', 'max:80'],
            'max_score'         => ['required', 'numeric', 'min:1', 'max:1000'],
            'graded_at'         => ['nullable', 'date'],
            'rows'              => ['required', 'array', 'min:1', 'max:500'],
            'rows.*.student_id' => ['required', 'integer', 'exists:users,id'],
            'rows.*.score'      => ['nullable', 'numeric', 'min:0'],
            'rows.*.max_score'  => ['nullable', 'numeric', 'min:1', 'max:1000'],
            'rows.*.is_absent'  => ['nullable', 'boolean'],
            'rows.*.skip'       => ['nullable', 'boolean'],
            'rows.*.comment'    => ['nullable', 'string', 'max:2000'],
        ];
    }
}
