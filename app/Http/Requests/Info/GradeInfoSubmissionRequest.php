<?php

namespace App\Http\Requests\Info;

use App\Models\InfoSubmission;
use App\Services\InformatiqueAccess;
use Illuminate\Foundation\Http\FormRequest;

class GradeInfoSubmissionRequest extends FormRequest
{
    public function authorize(): bool
    {
        $sub = $this->route('submission');
        return $sub instanceof InfoSubmission
            && InformatiqueAccess::isInformatiqueTeacher($this->user())
            && (int) ($sub->exercise?->lesson?->teacher_id ?? 0) === (int) $this->user()->id;
    }

    public function rules(): array
    {
        $sub = $this->route('submission');
        $maxPoints = $sub instanceof InfoSubmission ? (float) ($sub->exercise?->points ?? 20) : 20.0;

        return [
            'score'            => ['required', 'numeric', 'min:0', 'max:' . $maxPoints],
            'teacher_feedback' => ['nullable', 'string', 'max:4000'],
        ];
    }
}
