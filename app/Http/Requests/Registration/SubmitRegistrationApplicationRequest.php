<?php

namespace App\Http\Requests\Registration;

use Illuminate\Foundation\Http\FormRequest;

class SubmitRegistrationApplicationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // Public registration endpoint (time-window & whitelist enforced in controller)
    }

    public function rules(): array
    {
        return [
            'student_code'       => ['required', 'string', 'min:2', 'max:60'],
            'first_name'         => ['required', 'string', 'min:2', 'max:120'],
            'last_name'          => ['required', 'string', 'min:2', 'max:120'],
            'date_of_birth'      => ['required', 'date', 'before:today'],
            'gender'             => ['required', 'in:m,f'],
            'email'              => ['required', 'email', 'max:190'],
            'phone'              => ['nullable', 'string', 'max:50'],
            'address'            => ['nullable', 'string', 'max:255'],
            'requested_class_id' => ['required', 'integer', 'exists:degrees,id'],
            'parent_first_name'  => ['required', 'string', 'min:2', 'max:120'],
            'parent_last_name'   => ['required', 'string', 'min:2', 'max:120'],
            'parent_email'       => ['required', 'email', 'max:190'],
            'parent_phone'       => ['required', 'string', 'min:6', 'max:50'],
            'documents'          => ['nullable', 'array', 'max:5'],
            'documents.*'        => ['file', 'mimes:pdf,jpg,jpeg,png', 'max:5120'],
            'document_labels'    => ['nullable', 'array', 'max:5'],
            'document_labels.*'  => ['nullable', 'string', 'max:120'],
        ];
    }

    public function messages(): array
    {
        return [
            'student_code.required'       => 'Le code élève (Massar / CNE / Matricule) est obligatoire.',
            'documents.*.mimes'           => 'Les pièces justificatives doivent être au format PDF, JPG ou PNG uniquement.',
            'documents.*.max'             => 'Chaque pièce justificative ne doit pas dépasser 5 Mo.',
            'requested_class_id.required' => 'Veuillez sélectionner la classe demandée.',
            'parent_email.email'          => "L'adresse e-mail du tuteur n'est pas valide.",
        ];
    }
}
