<?php

namespace App\Http\Controllers\Teacher;

use App\Http\Controllers\Controller;
use App\Models\Test;
use App\Models\TestQuestion;
use App\Support\HtmlSanitizer;
use Illuminate\Http\Request;

class TestQuestionController extends Controller
{
    public function store(Request $request, Test $test)
    {
        $this->authorize('update', $test);

        $data = $request->validate([
            'statement'     => ['required', 'string', 'max:20000'],
            'options'       => ['required', 'array', 'min:2', 'max:10'],
            'options.*'     => ['required', 'string', 'max:1000'],
            'correct_index' => ['required', 'integer', 'min:0'],
            'order'         => ['nullable', 'integer', 'min:0'],
            'difficulty'    => ['nullable', 'integer', 'min:1', 'max:5'],
            'categories'    => ['nullable', 'array', 'max:20'],
            'categories.*'  => ['nullable', 'string', 'max:100'],
            'images'        => ['nullable', 'array', 'max:10'],
            'images.*'      => ['nullable', 'string', 'max:2048'],
        ]);

        if ((int) $data['correct_index'] >= count($data['options'])) {
            return response()->json([
                'message' => 'L\'indice de réponse correcte est hors limites.',
                'errors'  => ['correct_index' => ['Indice invalide.']],
            ], 422);
        }

        // Sanitize rich-text HTML statement & strip unsafe image URLs
        $cleanStatement = HtmlSanitizer::clean($data['statement']);
        $safeImages = array_values(array_filter(
            $data['images'] ?? [],
            fn ($url) => is_string($url) && HtmlSanitizer::isSafeUrl($url)
        ));

        $order = $data['order'] ?? (($test->questions()->max('order') ?? 0) + 1);

        $question = TestQuestion::create([
            'test_id'        => $test->id,
            'statement'      => $cleanStatement,
            'options'        => array_values($data['options']),
            'correct_answer' => (string) $data['correct_index'],
            'order'          => $order,
            'difficulty'     => $data['difficulty'] ?? 1,
            'categories'     => $data['categories'] ?? [],
            'images'         => $safeImages,
        ]);

        $question->makeVisible('correct_answer');

        return response()->json($question, 201);
    }
}
