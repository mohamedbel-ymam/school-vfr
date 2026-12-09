<?php

namespace App\Http\Requests\Info;

use App\Services\InformatiqueAccess;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreInfoExerciseRequest extends FormRequest
{
    public function authorize(): bool
    {
        return InformatiqueAccess::isInformatiqueTeacher($this->user());
    }

    public function rules(): array
    {
        return [
            'title'                                => ['required', 'string', 'min:3', 'max:200'],
            'instructions_md'                      => ['required', 'string', 'max:30000'],
            'starter_code'                         => ['required', 'array', 'max:4'],
            'starter_code.python'                  => ['nullable', 'string', 'max:30000'],
            'starter_code.html'                    => ['nullable', 'string', 'max:30000'],
            'starter_code.css'                     => ['nullable', 'string', 'max:30000'],
            'expected_output_or_tests'             => ['required', 'array', 'max:25'],
            'expected_output_or_tests.*.label'     => ['required', 'string', 'max:200'],
            'expected_output_or_tests.*.type'      => ['required', 'string', Rule::in(['stdout_contains', 'stdout_equals', 'python_assert', 'dom_exists', 'dom_min_count', 'dom_text_contains', 'css_equals'])],
            'expected_output_or_tests.*.value'     => ['nullable', 'string', 'max:1000'],
            'expected_output_or_tests.*.selector'  => ['nullable', 'string', 'max:200'],
            'expected_output_or_tests.*.property'  => ['nullable', 'string', 'max:100'],
            'expected_output_or_tests.*.count'     => ['nullable', 'integer', 'min:1', 'max:100'],
            'points'                               => ['sometimes', 'numeric', 'min:1', 'max:100'],
            'due_date'                             => ['nullable', 'date'],
        ];
    }
}
