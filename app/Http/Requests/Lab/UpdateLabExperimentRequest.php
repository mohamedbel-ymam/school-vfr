<?php

namespace App\Http\Requests\Lab;

use App\Models\LabExperiment;
use App\Rules\SafeJsonPayload;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateLabExperimentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) ($this->user()?->isAdminOrSuperAdmin() ?? false);
    }

    public function rules(): array
    {
        $experiment = $this->route('experiment');
        $ignoreId = $experiment instanceof LabExperiment ? $experiment->id : $experiment;

        return [
            'subject'            => ['sometimes', 'string', Rule::in(LabExperiment::SUBJECTS)],
            'title'              => ['sometimes', 'string', 'min:3', 'max:200'],
            'slug'               => ['sometimes', 'string', 'max:200', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/', Rule::unique('lab_experiments', 'slug')->ignore($ignoreId)],
            'description'        => ['sometimes', 'string', 'max:4000'],
            'difficulty_level'   => ['sometimes', 'string', Rule::in(LabExperiment::DIFFICULTIES)],
            'simulation_type'    => ['sometimes', 'string', 'max:60', 'regex:/^[a-z0-9_]+$/'],
            'default_parameters'  => ['sometimes', 'array', 'max:40', new SafeJsonPayload(maxBytes: 16384, maxDepth: 4, maxNodes: 200)],
            'instructions'        => ['sometimes', 'array', 'max:30', new SafeJsonPayload(maxBytes: 32768, maxDepth: 4, maxNodes: 250, maxStringLength: 2000)],
            'is_active'           => ['sometimes', 'boolean'],
            'requires_assignment' => ['sometimes', 'boolean'],
            'target_level'        => ['nullable', 'string', 'max:120'],
            'course_chapter'      => ['nullable', 'string', 'max:200'],
        ];
    }
}
