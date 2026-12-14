<?php

namespace App\Http\Requests\InfoSession;

use Illuminate\Foundation\Http\FormRequest;

class StoreSmsScheduleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) ($this->user() && $this->user()->isAdminOrSuperAdmin());
    }

    public function rules(): array
    {
        return [
            'group_id'          => ['required', 'integer', 'exists:groups,id'],
            'session_date'      => ['required', 'date'],
            'session_time'      => ['required', 'string', 'regex:/^([01]?\d|2[0-3])\s*([hH:])\s*([0-5]\d)?$/'],
            'send_at'           => ['required', 'date'],
            'message_template'  => ['required', 'string', 'min:10', 'max:600'],
            'channels'          => ['sometimes', 'array', 'min:1'],
            'channels.*'        => ['string', 'in:in_app_push,email,sms'],
            'include_parents'   => ['sometimes', 'boolean'],
            'sms_fallback_only' => ['sometimes', 'boolean'],
            'auto_enabled'      => ['sometimes', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'session_time.required' => "L'heure de la séance d'informatique est obligatoire.",
            'session_time.regex'    => "Format d'heure invalide (exemples : 14:30 ou 14h30).",
        ];
    }
}
