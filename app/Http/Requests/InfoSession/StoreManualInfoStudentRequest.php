<?php

namespace App\Http\Requests\InfoSession;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rules\Password;

class StoreManualInfoStudentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) ($this->user() && $this->user()->isAdminOrSuperAdmin());
    }

    protected function prepareForValidation(): void
    {
        $rawGender = mb_strtolower(trim((string) $this->input('gender', '')));
        $normGender = match ($rawGender) {
            'm', 'male', 'masculin', 'homme' => 'm',
            'f', 'female', 'feminin', 'féminin', 'femme' => 'f',
            default => $rawGender ?: null,
        };

        $this->merge([
            'first_name'   => trim((string) $this->input('first_name', '')),
            'last_name'    => trim((string) $this->input('last_name', '')),
            'email'        => mb_strtolower(trim((string) $this->input('email', ''))),
            'gender'       => $normGender,
            'phone'        => trim((string) $this->input('phone', '')) ?: null,
            'parent_name'  => trim((string) $this->input('parent_name', '')) ?: null,
            'parent_email' => mb_strtolower(trim((string) $this->input('parent_email', ''))) ?: null,
        ]);
    }

    public function rules(): array
    {
        return [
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
            'group_id'     => ['nullable', 'integer', 'exists:groups,id'],
            'gender'       => ['nullable', 'in:m,f'],
            'phone'        => ['nullable', 'string', 'regex:/^[0-9+\s\-().]{8,20}$/', 'unique:users,phone'],
            'parent_name'  => ['nullable', 'string', 'min:2', 'max:200'],
            'parent_email' => ['nullable', 'string', 'email:rfc', 'max:190', 'different:email'],
            'password'     => ['nullable', 'string', Password::min(8)->letters()->numbers()],
        ];
    }

    public function messages(): array
    {
        return [
            'email.regex'            => "L'email étudiant doit obligatoirement se terminer par @takwa.com.",
            'email.unique'           => "Cet email @takwa.com est déjà utilisé par un autre utilisateur.",
            'phone.unique'           => "Ce numéro de téléphone est déjà associé à un autre utilisateur.",
            'parent_email.different' => "L'email du parent doit être différent de l'email étudiant.",
        ];
    }
}
