<?php

namespace App\Http\Requests\InfoSession;

use Illuminate\Foundation\Http\FormRequest;

class StoreAllowedStudentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) ($this->user() && $this->user()->isAdminOrSuperAdmin());
    }

    public function rules(): array
    {
        if ($this->hasFile('csv_file')) {
            return [
                'csv_file'  => ['required', 'file', 'mimes:csv,txt,vcf', 'max:4096'],
                'degree_id' => ['nullable', 'integer', 'exists:degrees,id'],
            ];
        }

        if ($this->filled('bulk_lines')) {
            return [
                'bulk_lines' => ['required', 'string', 'max:50000'],
                'degree_id'  => ['nullable', 'integer', 'exists:degrees,id'],
            ];
        }

        return [
            'first_name' => ['required', 'string', 'min:2', 'max:120'],
            'last_name'  => ['required', 'string', 'min:2', 'max:120'],
            'degree_id'  => ['nullable', 'integer', 'exists:degrees,id'],
        ];
    }
}
