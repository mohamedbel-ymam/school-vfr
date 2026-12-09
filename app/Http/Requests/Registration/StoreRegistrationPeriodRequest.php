<?php

namespace App\Http\Requests\Registration;

use Illuminate\Foundation\Http\FormRequest;

class StoreRegistrationPeriodRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) ($this->user()?->isAdminOrSuperAdmin() ?? false);
    }

    public function rules(): array
    {
        return [
            'academic_year'             => ['required', 'string', 'max:20'],
            'title'                     => ['required', 'string', 'min:3', 'max:200'],
            'starts_at'                 => ['required', 'date'],
            'ends_at'                   => ['required', 'date', 'after:starts_at'],
            'is_active'                 => ['sometimes', 'boolean'],
            'allowed_levels'            => ['nullable', 'array', 'max:50'],
            'allowed_levels.*'          => ['integer', 'exists:degrees,id'],
            'require_pre_authorization' => ['sometimes', 'boolean'],
            'max_capacity_per_class'    => ['nullable', 'integer', 'min:1', 'max:500'],
            'instructions_fr'           => ['nullable', 'string', 'max:10000'],
        ];
    }
}
