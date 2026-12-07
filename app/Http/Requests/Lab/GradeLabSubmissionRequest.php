<?php

namespace App\Http\Requests\Lab;

use App\Models\LabSubmission;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class GradeLabSubmissionRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();
        $submission = $this->route('submission');

        if (!$user || !$submission instanceof LabSubmission) {
            return false;
        }

        return $user->can('grade', $submission);
    }

    public function rules(): array
    {
        return [
            'score'            => ['required', 'numeric', 'min:0'],
            'teacher_feedback' => ['nullable', 'string', 'max:4000'],
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator) {
                $submission = $this->route('submission');
                if ($submission instanceof LabSubmission) {
                    $maxScore = (float) ($submission->assignment?->max_score ?? 20);
                    if ((float) $this->input('score') > $maxScore) {
                        $validator->errors()->add(
                            'score',
                            "La note ne peut pas dépasser le barème maximal ({$maxScore})."
                        );
                    }
                }
            },
        ];
    }
}
