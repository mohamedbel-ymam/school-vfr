<?php

namespace App\Http\Requests\Lab;

use App\Models\LabAssignment;
use App\Rules\SafeJsonPayload;
use Illuminate\Foundation\Http\FormRequest;

class SaveLabSubmissionRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();
        $assignment = $this->route('assignment');

        if (!$user || !$user->isStudent() || !$assignment instanceof LabAssignment) {
            return false;
        }

        // Student can ONLY save/submit assignments belonging to their own class
        return (int) $assignment->class_id === (int) $user->degree_id;
    }

    public function rules(): array
    {
        return [
            'recorded_data'              => [
                'nullable',
                'array',
                'max:20',
                new SafeJsonPayload(maxBytes: 65536, maxDepth: 4, maxNodes: 1500, maxStringLength: 500),
            ],
            'recorded_data.variables'        => ['sometimes', 'array', 'max:40'],
            'recorded_data.measurements'     => ['sometimes', 'array', 'max:200'],
            'recorded_data.graph_points'     => ['sometimes', 'array', 'max:500'],
            'recorded_data.graph_points.*.x' => ['required_with:recorded_data.graph_points', 'numeric'],
            'recorded_data.graph_points.*.y' => ['required_with:recorded_data.graph_points', 'numeric'],
            'recorded_data.duration_seconds' => ['sometimes', 'integer', 'min:0', 'max:86400'],
            'recorded_data.notes'            => ['sometimes', 'nullable', 'string', 'max:2000'],
            'student_conclusion'             => ['nullable', 'string', 'max:5000'],
        ];
    }
}
