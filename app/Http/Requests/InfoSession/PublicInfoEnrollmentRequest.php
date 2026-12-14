<?php

namespace App\Http\Requests\InfoSession;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rules\Password;

class PublicInfoEnrollmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'access_code'  => strtoupper(preg_replace('/\s+/', '', (string) $this->input('access_code', '')) ?? ''),
            'first_name'   => trim((string) $this->input('first_name', '')),
            'last_name'    => trim((string) $this->input('last_name', '')),
            'email'        => mb_strtolower(trim((string) $this->input('email', ''))),
            'phone'        => trim((string) $this->input('phone', '')),
            'parent_name'  => trim((string) $this->input('parent_name', '')),
            'parent_email' => mb_strtolower(trim((string) $this->input('parent_email', ''))),
        ]);
    }

    public function rules(): array
    {
        return [
            'access_code'  => ['required', 'string', 'min:4', 'max:16'],
            'first_name'   => ['required', 'string', 'min:2', 'max:120'],
            'last_name'    => ['required', 'string', 'min:2', 'max:120'],
            'email'        => [
                'required',
                'string',
                'email:rfc',
                'max:190',
                'regex:/^[a-zA-Z0-9._%+\-]+@takwa\.com$/i',
                'unique:users,email',
            ],
            'degree_id'    => ['required', 'integer', 'exists:degrees,id'],
            'phone'        => ['required', 'string', 'regex:/^[0-9+\s\-().]{8,20}$/', 'unique:users,phone'],
            'parent_name'  => ['required', 'string', 'min:3', 'max:200'],
            'parent_email' => ['required', 'string', 'email:rfc', 'max:190', 'different:email'],
            'password'     => ['required', 'string', 'confirmed', Password::min(8)->letters()->numbers()],
        ];
    }

    public function messages(): array
    {
        return [
            'access_code.required'  => "Le code d'accès temporaire (1 min) est obligatoire.",
            'email.regex'           => "L'adresse email de l'étudiant doit obligatoirement se terminer par @takwa.com.",
            'email.unique'          => "Cet email @takwa.com est déjà enregistré.",
            'phone.unique'          => "Ce numéro de téléphone est déjà enregistré.",
            'phone.regex'           => "Format de numéro de téléphone invalide.",
            'degree_id.exists'      => "Le niveau sélectionné n'existe pas.",
            'parent_email.different' => "L'email du parent doit être différent de l'email de l'étudiant.",
            'password.confirmed'    => "La confirmation du mot de passe ne correspond pas.",
        ];
    }
}
