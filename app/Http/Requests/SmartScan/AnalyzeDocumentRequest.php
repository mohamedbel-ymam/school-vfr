<?php

namespace App\Http\Requests\SmartScan;

use Illuminate\Foundation\Http\FormRequest;

class AnalyzeDocumentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->isAdminOrSuperAdmin();
    }

    public function rules(): array
    {
        $maxKb = max(1024, (int) config('services.smart_scan.max_mb', 12) * 1024);

        return [
            'document_type' => ['required', 'string', 'in:absences,grades,evaluations'],
            'file'          => ['required', 'file', 'mimes:jpg,jpeg,png,webp,pdf', "max:{$maxKb}"],
            'degree_id'     => ['required', 'integer', 'exists:degrees,id'],
            'group_id'      => ['nullable', 'integer', 'exists:groups,id'],

            // Absences context
            'week_number'   => ['nullable', 'integer', 'min:1', 'max:53'],
            'year'          => ['nullable', 'integer', 'min:2020', 'max:2035'],

            // Grades context
            'subject_id'    => ['nullable', 'integer', 'exists:subjects,id'],
            'term'          => ['nullable', 'string', 'max:10'],
            'exam_type'     => ['nullable', 'string', 'max:20'],
            'title'         => ['nullable', 'string', 'max:80'],
            'max_score'     => ['nullable', 'numeric', 'min:1', 'max:1000'],
            'graded_at'     => ['nullable', 'date'],

            // Evaluations context
            'teacher_id'    => ['nullable', 'integer', 'exists:users,id'],
            'rater_role'    => ['nullable', 'string', 'in:teacher,admin'],
            'rated_at'      => ['nullable', 'date'],
        ];
    }
}
