<?php

namespace App\Http\Requests\Info;

use App\Services\InformatiqueAccess;
use Illuminate\Foundation\Http\FormRequest;

class SubmitInfoCodeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return InformatiqueAccess::isInformatiqueStudent($this->user());
    }

    public function rules(): array
    {
        return [
            'submitted_code'        => ['required', 'array', 'max:4'],
            'submitted_code.python' => ['nullable', 'string', 'max:30000'],
            'submitted_code.html'   => ['nullable', 'string', 'max:30000'],
            'submitted_code.css'    => ['nullable', 'string', 'max:30000'],
            'passed_tests'          => ['sometimes', 'boolean'],
        ];
    }
}
