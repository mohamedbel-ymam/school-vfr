<?php

namespace App\Http\Requests\InfoSession;

use Illuminate\Foundation\Http\FormRequest;

class SendGroupSmsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) ($this->user() && $this->user()->isAdminOrSuperAdmin());
    }

    public function rules(): array
    {
        return [
            'group_id'     => ['required', 'integer', 'exists:groups,id'],
            'session_time' => ['required', 'string', 'regex:/^([01]?\d|2[0-3])\s*([hH:])\s*([0-5]\d)?$/'],
            'session_date' => ['nullable', 'date'],
            'message'      => ['required', 'string', 'min:10', 'max:600'],
        ];
    }

    public function messages(): array
    {
        return [
            'session_time.required' => "L'heure de la séance d'informatique est obligatoire.",
            'session_time.regex'    => "Format d'heure invalide (exemples acceptés : 14:30, 14h30, 09h00).",
            'message.required'      => "Le contenu du message SMS est obligatoire.",
        ];
    }
}
