<?php

namespace App\Http\Requests\Info;

use App\Models\InfoLesson;
use App\Services\InformatiqueAccess;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreInfoLessonRequest extends FormRequest
{
    public function authorize(): bool
    {
        return InformatiqueAccess::isInformatiqueTeacher($this->user());
    }

    public function rules(): array
    {
        return [
            'class_id'                               => ['nullable', 'integer', 'exists:degrees,id'],
            'language'                               => ['required', 'string', Rule::in(InfoLesson::LANGUAGES)],
            'title'                                  => ['required', 'string', 'min:3', 'max:200'],
            'slug'                                   => ['nullable', 'string', 'max:200', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/', 'unique:info_lessons,slug'],
            'documentation_md'                       => ['required', 'string', 'max:60000'],
            'tutorial_steps'                         => ['required', 'array', 'max:20'],
            'tutorial_steps.*.title'                 => ['required', 'string', 'max:200'],
            'tutorial_steps.*.explanation'           => ['required', 'string', 'max:4000'],
            'tutorial_steps.*.starter_code'          => ['required', 'array', 'max:4'],
            'tutorial_steps.*.starter_code.python'   => ['nullable', 'string', 'max:30000'],
            'tutorial_steps.*.starter_code.html'     => ['nullable', 'string', 'max:30000'],
            'tutorial_steps.*.starter_code.css'      => ['nullable', 'string', 'max:30000'],
            'order_index'                            => ['sometimes', 'integer', 'min:0', 'max:999'],
            'is_published'                           => ['sometimes', 'boolean'],
        ];
    }

    public function withValidator($validator): void
    {
        $validator->after(function ($v) {
            $classId = $this->input('class_id');
            if ($classId !== null) {
                $allowed = InformatiqueAccess::teacherClassIds($this->user());
                if (!empty($allowed) && !in_array((int) $classId, $allowed, true)) {
                    $v->errors()->add('class_id', "Vous n'êtes pas affecté à cette classe en Informatique.");
                }
            }
        });
    }
}
