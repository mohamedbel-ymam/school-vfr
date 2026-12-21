<?php

namespace App\Http\Requests\Lab;

use App\Models\LabExperiment;
use App\Rules\SafeJsonPayload;
use App\Services\Elab\ElabSubjectScopeService;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class StoreLabAssignmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();
        if (!$user || !$user->hasAnyRoleSafe(['teacher', 'admin', 'superadmin'])) {
            return false;
        }

        if (!$user->isAdminOrSuperAdmin()) {
            // Enforce teacher can only assign labs to their assigned classes (degrees)
            if ($this->filled('class_id') && !$user->canAccessDegree((int) $this->input('class_id'))) {
                return false;
            }

            // Enforce teacher can ONLY assign experiments belonging to their E-Lab discipline(s)
            // (Informatique teachers have full access; other teachers strictly their own subject or nothing)
            if ($this->filled('experiment_id')) {
                $exp = LabExperiment::find((int) $this->input('experiment_id'));
                if ($exp && !app(ElabSubjectScopeService::class)->canAccessSubject($user, (string) $exp->subject)) {
                    return false;
                }
            }
        }

        return true;
    }

    public function rules(): array
    {
        return [
            'experiment_id'     => ['required', 'integer', 'exists:lab_experiments,id'],
            'class_id'          => ['required', 'integer', 'exists:degrees,id'],
            'title'             => ['required', 'string', 'min:3', 'max:200'],
            'custom_parameters' => ['nullable', 'array', 'max:30', new SafeJsonPayload(maxBytes: 8192, maxDepth: 3, maxNodes: 100, maxStringLength: 200)],
            'due_date'          => ['nullable', 'date'],
            'max_score'         => ['sometimes', 'numeric', 'min:1', 'max:100'],
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator) {
                if ($this->filled('experiment_id')) {
                    $exp = LabExperiment::find((int) $this->input('experiment_id'));
                    if ($exp && !$exp->is_active) {
                        $validator->errors()->add('experiment_id', 'Cette expérience E-Lab est actuellement désactivée.');
                    }
                }
            },
        ];
    }
}
