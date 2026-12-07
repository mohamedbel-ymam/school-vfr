<?php

namespace App\Http\Controllers;

use App\Models\Homework;
use App\Models\User;
use App\Notifications\HomeworkAssigned;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;

class HomeworkController extends Controller
{
    private function normalizeDate(?string $v): ?string
    {
        if ($v === null || $v === '') {
            return $v;
        }
        $v = trim($v);
        if (preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/', $v)) {
            return str_replace('T', ' ', $v) . ':00';
        }
        return $v;
    }

    public function adminIndex(Request $r)
    {
        $q = Homework::query()->latest('id');

        if ($r->filled('degree_id')) {
            $q->where('degree_id', $r->integer('degree_id'));
        }
        if ($r->filled('teacher_id')) {
            $q->where('teacher_id', $r->integer('teacher_id'));
        }

        if ($s = trim((string) $r->query('search', ''))) {
            $like = '%' . addcslashes($s, '%_\\') . '%';
            $q->where(function ($w) use ($like) {
                $w->where('title', 'like', $like)
                    ->orWhere('teacher_name', 'like', $like)
                    ->orWhere('subject_name', 'like', $like);
            });
        }

        if ($due = $r->query('due')) {
            if ($due === 'upcoming') {
                $q->where(fn ($w) => $w->whereNull('due_at')->orWhere('due_at', '>=', now()));
            }
            if ($due === 'past') {
                $q->where('due_at', '<', now());
            }
        }

        $perPage = max(1, min((int) $r->integer('per_page', 20), 100));

        return response()->json(['data' => $q->with(['degree:id,name,slug'])->paginate($perPage)]);
    }

    public function teacherIndex(Request $r)
    {
        $t = $r->user();
        $items = Homework::where('teacher_id', $t->id)
            ->latest('id')
            ->with(['degree:id,name,slug'])
            ->paginate(20);

        return response()->json(['data' => $items]);
    }

    public function studentIndex(Request $r)
    {
        $s = $r->user();
        if (!$s->degree_id) {
            return response()->json(['data' => ['data' => []]]);
        }

        $items = Homework::where('degree_id', $s->degree_id)
            ->with(['degree:id,name,slug'])
            ->latest('id')
            ->paginate(20);

        return response()->json(['data' => $items]);
    }

    public function parentIndex(Request $r)
    {
        $p = $r->user();
        $degreeIds = $p->children()->pluck('degree_id')->filter()->unique()->values();
        if ($degreeIds->isEmpty()) {
            return response()->json(['data' => ['data' => []]]);
        }

        $items = Homework::whereIn('degree_id', $degreeIds)
            ->with(['degree:id,name,slug'])
            ->latest('id')
            ->paginate(20);

        return response()->json(['data' => $items]);
    }

    public function store(Request $r)
    {
        $r->merge([
            'due_at' => $this->normalizeDate($r->input('due_at')),
        ]);

        // Strict MIME allowlist (blocks .html, .svg, .js, .php uploads)
        $data = $r->validate([
            'title'       => ['required', 'string', 'max:200'],
            'description' => ['nullable', 'string', 'max:5000'],
            'degree_id'   => ['required', 'integer', 'exists:degrees,id'],
            'due_at'      => ['nullable', 'date'],
            'file'        => ['required', 'file', 'mimes:pdf,doc,docx,xls,xlsx,ppt,pptx,txt,png,jpg,jpeg,webp', 'max:20480'],
        ]);

        $t = $r->user();
        abort_unless($t->canAccessDegree((int) $data['degree_id']), 403, 'Classe non assignée.');

        try {
            $file = $r->file('file');
            $path = $file->store("homeworks/{$data['degree_id']}/" . date('Y/m'), 'public');

            $subject = method_exists($t, 'subject') ? $t->subject : null;

            $hw = Homework::create([
                'title'         => $data['title'],
                'description'   => $data['description'] ?? null,
                'due_at'        => !empty($data['due_at']) ? Carbon::parse($data['due_at']) : null,
                'file_path'     => $path,
                'original_name' => basename($file->getClientOriginalName()),
                'mime_type'     => $file->getMimeType() ?: 'application/octet-stream',
                'size'          => $file->getSize(),
                'teacher_id'    => $t->id,
                'teacher_name'  => trim("{$t->firstname} {$t->lastname}"),
                'subject_id'    => $subject?->id,
                'subject_name'  => $subject?->name,
                'degree_id'     => (int) $data['degree_id'],
            ]);

            try {
                $admins = User::query()
                    ->where(fn ($q) => $q->role(['admin', 'superadmin'])->orWhereIn('role', ['admin', 'superadmin']))
                    ->get();

                if ($admins->isNotEmpty()) {
                    Notification::send($admins, new HomeworkAssigned([
                        'title'   => 'Nouveau devoir',
                        'message' => "{$hw->teacher_name} a donné « {$hw->title} »"
                            . ($hw->due_at ? ' (échéance: ' . $hw->due_at->format('Y-m-d H:i') . ')' : '')
                            . ' pour le niveau sélectionné.',
                        'meta'    => [
                            'homework_id' => $hw->id,
                            'degree_id'   => $hw->degree_id,
                            'subject'     => $hw->subject_name,
                            'teacher'     => $hw->teacher_name,
                            'due_at'      => $hw->due_at?->toIso8601String(),
                        ],
                    ]));
                }
            } catch (\Throwable $e) {
                Log::warning('Homework admin notifications failed', ['error' => $e->getMessage()]);
            }

            try {
                User::query()
                    ->where(fn ($q) => $q->role('student')->orWhere('role', 'student'))
                    ->where('degree_id', $hw->degree_id)
                    ->orderBy('id')
                    ->chunkById(200, function ($students) use ($hw) {
                        Notification::send($students, new HomeworkAssigned([
                            'title'   => 'Nouveau devoir',
                            'message' => "{$hw->teacher_name} a donné « {$hw->title} »"
                                . ($hw->subject_name ? ' (' . $hw->subject_name . ')' : '')
                                . ($hw->due_at ? ' · Échéance: ' . $hw->due_at->format('Y-m-d H:i') : '')
                                . ' pour votre niveau.',
                            'meta'    => [
                                'homework_id' => $hw->id,
                                'degree_id'   => $hw->degree_id,
                                'subject'     => $hw->subject_name,
                                'teacher'     => $hw->teacher_name,
                                'due_at'      => $hw->due_at?->toIso8601String(),
                                'file_url'    => $hw->file_url,
                            ],
                        ]));
                    });
            } catch (\Throwable $e) {
                Log::warning('Homework student notifications failed', ['error' => $e->getMessage()]);
            }

            return response()->json(['data' => $hw->load('degree:id,name,slug')], 201);
        } catch (\Throwable $e) {
            report($e);
            return response()->json(['message' => 'Upload failed.'], 500);
        }
    }

    public function destroy(Request $r, Homework $homework)
    {
        $this->authorize('delete', $homework);

        Storage::disk('public')->delete($homework->file_path);
        $homework->delete();

        return response()->json(['message' => 'Devoir supprimé']);
    }
}
