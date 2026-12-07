<?php

namespace App\Http\Requests\Lab;

use App\Models\LabAssignment;
use App\Rules\SafeJsonPayload;
use Illuminate\Foundation\Http\FormRequest;

class UpdateLabAssignmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();
        $assignment = $this->route('assignment');

        if (!$user || !$assignment instanceof LabAssignment) {
            return false;
        }

        if (!$user->can('update', $assignment)) {
            return false;
        }

        if ($this->filled('class_id') && !$user->isAdminOrSuperAdmin()) {
            return $user->canAccessDegree((int) $this->input('class_id'));
        }

        return true;
    }

    public function rules(): array
    {
        return [
            'class_id'          => ['sometimes', 'integer', 'exists:degrees,id'],
            'title'             => ['sometimes', 'string', 'min:3', 'max:200'],
            'custom_parameters' => ['nullable', 'array', 'max:30', new SafeJsonPayload(maxBytes: 8192, maxDepth: 3, maxNodes: 100, maxStringLength: 200)],
            'due_date'          => ['nullable', 'date'],
            'max_score'         => ['sometimes', 'numeric', 'min:1', 'max:100'],
        ];
    }
}
