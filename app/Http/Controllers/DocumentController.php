<?php

namespace App\Http\Controllers;

use App\Models\Document;
use App\Models\User;
use App\Notifications\DocumentUploaded;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;

class DocumentController extends Controller
{
    public function adminIndex(Request $r)
    {
        $q = Document::query()->latest('id')->with(['degree:id,name,slug']);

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

        $perPage = max(1, min((int) $r->integer('per_page', 20), 100));

        return response()->json(['data' => $q->paginate($perPage)]);
    }

    public function teacherIndex(Request $r)
    {
        $t = $r->user();
        $items = Document::where('teacher_id', $t->id)
            ->with(['degree:id,name,slug'])
            ->latest('id')
            ->paginate(20);

        return response()->json(['data' => $items]);
    }

    public function studentIndex(Request $r)
    {
        $s = $r->user();
        if (!$s->degree_id) {
            return response()->json(['data' => ['data' => []]]);
        }

        $items = Document::where('degree_id', $s->degree_id)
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

        $items = Document::whereIn('degree_id', $degreeIds)
            ->with(['degree:id,name,slug'])
            ->latest('id')
            ->paginate(20);

        return response()->json(['data' => $items]);
    }

    public function store(Request $r)
    {
        $t = $r->user();

        $data = $r->validate([
            'title'       => ['required', 'string', 'max:200'],
            'description' => ['nullable', 'string', 'max:5000'],
            'degree_id'   => ['required', 'integer', 'exists:degrees,id'],
            'file'        => ['required', 'file', 'mimes:pdf', 'max:10240'],
        ]);

        abort_unless($t->canAccessDegree((int) $data['degree_id']), 403, 'Classe non assignée.');

        $file = $r->file('file');
        $path = $file->store("documents/{$data['degree_id']}/" . date('Y/m'), 'public');

        $subject = $t->subject;
        $doc = Document::create([
            'title'         => $data['title'],
            'description'   => $data['description'] ?? null,
            'file_path'     => $path,
            'original_name' => basename($file->getClientOriginalName()),
            'mime_type'     => $file->getMimeType() ?: 'application/pdf',
            'size'          => $file->getSize(),
            'teacher_id'    => $t->id,
            'teacher_name'  => trim("{$t->firstname} {$t->lastname}"),
            'subject_id'    => $subject?->id,
            'subject_name'  => $subject?->name,
            'degree_id'     => (int) $data['degree_id'],
        ]);

        // Notify admins in batch
        $admins = User::query()
            ->where(fn ($q) => $q->role(['admin', 'superadmin'])->orWhereIn('role', ['admin', 'superadmin']))
            ->get();

        if ($admins->isNotEmpty()) {
            Notification::send($admins, new DocumentUploaded([
                'title'   => 'Nouveau document',
                'message' => "{$doc->teacher_name} a partagé « {$doc->title} » pour le niveau sélectionné.",
                'meta'    => [
                    'document_id' => $doc->id,
                    'degree_id'   => $doc->degree_id,
                    'subject'     => $doc->subject_name,
                    'teacher'     => $doc->teacher_name,
                ],
            ]));
        }

        // Notify students in chunks
        User::query()
            ->where(fn ($q) => $q->role('student')->orWhere('role', 'student'))
            ->where('degree_id', $doc->degree_id)
            ->orderBy('id')
            ->chunkById(200, function ($students) use ($doc) {
                Notification::send($students, new DocumentUploaded([
                    'title'   => 'Nouveau document',
                    'message' => "{$doc->teacher_name} a partagé « {$doc->title} »"
                        . ($doc->subject_name ? ' (' . $doc->subject_name . ')' : '')
                        . ' pour votre niveau.',
                    'meta'    => [
                        'document_id' => $doc->id,
                        'degree_id'   => $doc->degree_id,
                        'subject'     => $doc->subject_name,
                        'teacher'     => $doc->teacher_name,
                        'file_url'    => $doc->file_url,
                    ],
                ]));
            });

        return response()->json(['data' => $doc->load('degree:id,name,slug')], 201);
    }

    public function destroy(Request $r, Document $document)
    {
        $this->authorize('delete', $document);

        Storage::disk('public')->delete($document->file_path);
        $document->delete();

        return response()->json(['message' => 'Document supprimé']);
    }
}
