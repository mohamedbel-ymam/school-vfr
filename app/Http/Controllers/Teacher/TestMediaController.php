<?php

namespace App\Http\Controllers\Teacher;

use App\Http\Controllers\Controller;
use App\Models\Test;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class TestMediaController extends Controller
{
    public function uploadImage(Request $request, Test $test)
    {
        $this->authorize('update', $test);

        $request->validate([
            'image' => ['required', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:4096'],
        ]);

        $path = $request->file('image')->store("tests/{$test->id}", 'public');

        $url = Storage::disk('public')->url($path);

        return response()->json([
            'path' => $path,
            'url'  => $url,
        ]);
    }
}
