<?php

namespace App\Http\Requests\Info;

use App\Models\InfoLesson;
use App\Services\InformatiqueAccess;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateInfoLessonRequest extends FormRequest
{
    public function authorize(): bool
    {
        $lesson = $this->route('lesson');
        return $lesson instanceof InfoLesson
            && InformatiqueAccess::isInformatiqueTeacher($this->user())
            && (int) $lesson->teacher_id === (int) $this->user()->id;
    }

    public function rules(): array
    {
        $lesson = $this->route('lesson');
        $ignoreId = $lesson instanceof InfoLesson ? $lesson->id : $lesson;

        return [
            'class_id'                               => ['nullable', 'integer', 'exists:degrees,id'],
            'language'                               => ['sometimes', 'string', Rule::in(InfoLesson::LANGUAGES)],
            'title'                                  => ['sometimes', 'string', 'min:3', 'max:200'],
            'slug'                                   => ['sometimes', 'string', 'max:200', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/', Rule::unique('info_lessons', 'slug')->ignore($ignoreId)],
            'documentation_md'                       => ['sometimes', 'string', 'max:60000'],
            'tutorial_steps'                         => ['sometimes', 'array', 'max:20'],
            'tutorial_steps.*.title'                 => ['required_with:tutorial_steps', 'string', 'max:200'],
            'tutorial_steps.*.explanation'           => ['required_with:tutorial_steps', 'string', 'max:4000'],
            'tutorial_steps.*.starter_code'          => ['required_with:tutorial_steps', 'array', 'max:4'],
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
