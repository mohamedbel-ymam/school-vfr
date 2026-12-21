<?php

namespace App\Http\Controllers;

use App\Http\Requests\Admin\StoreTimetableRequest;
use App\Http\Resources\TimetableResource;
use App\Models\Timetable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class TimetableController extends Controller
{
    public function index(Request $req)
    {
        $q = Timetable::query()
            ->with([
                'subject:id,name',
                'teacher:id,firstname,lastname',
                'room:id,name',
                'group:id,name,slug',
                'degree:id,name,slug',
            ]);

        $dow = $req->query('day_of_week') ?? $req->query('day');
        if ($dow) {
            $q->where('day_of_week', (int) $dow);
        }

        if ($req->filled('degree_id')) {
            $q->where('degree_id', (int) $req->query('degree_id'));
        }

        if ($req->filled('teacher_id')) {
            $q->where('teacher_id', (int) $req->query('teacher_id'));
        }

        if ($req->filled('week_start')) {
            $weekStart = $req->query('week_start');
            $q->where(function ($qq) use ($weekStart) {
                $qq->whereDate('week_start', $weekStart)
                    ->orWhereNull('week_start');
            });
        }

        if ($req->filled('group_id')) {
            $rawGroup = strtolower(trim((string) $req->query('group_id')));
            if ($rawGroup === 'none' || $rawGroup === 'null' || $rawGroup === '0') {
                $q->whereNull('group_id');
            } else {
                $groupId = (int) $rawGroup;
                $q->where(function ($qq) use ($groupId) {
                    $qq->whereNull('group_id')
                        ->orWhere('group_id', $groupId);
                });
            }
        }

        $q->orderBy('degree_id')
            ->orderBy('day_of_week')
            ->orderByRaw('CASE WHEN start_time IS NULL THEN 1 ELSE 0 END')
            ->orderBy('start_time');

        $perPage = max(1, min((int) $req->query('per_page', 100), 200));

        return TimetableResource::collection($q->paginate($perPage));
    }

    public function store(StoreTimetableRequest $request)
    {
        $validated = $request->validated();

        try {
            $data = $this->normalizedPayload($validated);
            $data['start_time'] = $this->toHMS($data['start_time'] ?? null);
            $data['end_time']   = $this->toHMS($data['end_time'] ?? null);

            $t = Timetable::create($data);
            $t->load(['subject:id,name', 'teacher:id,firstname,lastname', 'room:id,name', 'group:id,name,slug', 'degree:id,name,slug']);

            return response()->json([
                'ok'   => true,
                'item' => new TimetableResource($t),
            ], 201);
        } catch (\Throwable $e) {
            Log::error('[timetables.store] exception', ['error' => $e->getMessage()]);

            return response()->json([
                'message' => 'Erreur serveur lors de la création du créneau.',
            ], 500);
        }
    }

    public function show(Timetable $timetable)
    {
        $timetable->load(['subject:id,name', 'teacher:id,firstname,lastname', 'room:id,name', 'group:id,name,slug', 'degree:id,name,slug']);
        return new TimetableResource($timetable);
    }

    public function update(StoreTimetableRequest $request, Timetable $timetable)
    {
        $validated = $request->validated();

        try {
            $data = $this->normalizedPayload($validated);
            $data['start_time'] = $this->toHMS($data['start_time'] ?? null);
            $data['end_time']   = $this->toHMS($data['end_time'] ?? null);

            $timetable->update($data);
            $timetable->load(['subject:id,name', 'teacher:id,firstname,lastname', 'room:id,name', 'group:id,name,slug', 'degree:id,name,slug']);

            return response()->json([
                'ok'   => true,
                'item' => new TimetableResource($timetable),
            ]);
        } catch (\Throwable $e) {
            Log::error('[timetables.update] exception', ['error' => $e->getMessage()]);

            return response()->json([
                'message' => 'Erreur serveur lors de la mise à jour du créneau.',
            ], 500);
        }
    }

    public function destroy(Timetable $timetable)
    {
        abort_unless(request()->user()?->isAdminOrSuperAdmin(), 403);
        $timetable->delete();
        return response()->json(['ok' => true]);
    }

    public function duplicateWeek(Request $request)
    {
        abort_unless($request->user()?->isAdminOrSuperAdmin(), 403);

        $data = $request->validate([
            'from_week' => ['required', 'date'],
            'to_week'   => ['required', 'date', 'different:from_week'],
            'degree_id' => ['nullable', 'integer', 'exists:degrees,id'],
            'group_id'  => ['nullable', 'string'],
        ]);

        $query = Timetable::query()->whereDate('week_start', $data['from_week']);

        if (!empty($data['degree_id'])) {
            $query->where('degree_id', (int) $data['degree_id']);
        }

        if (isset($data['group_id']) && $data['group_id'] !== '') {
            $rawGroup = strtolower(trim((string) $data['group_id']));
            if (in_array($rawGroup, ['none', 'null', '0'], true)) {
                $query->whereNull('group_id');
            } elseif (is_numeric($rawGroup)) {
                $query->where('group_id', (int) $rawGroup);
            }
        }

        $sources = $query->get();
        if ($sources->isEmpty()) {
            return response()->json([
                'ok'      => true,
                'created' => 0,
                'message' => 'Aucune séance spécifique à dupliquer pour cette semaine.',
            ]);
        }

        $created = 0;

        DB::transaction(function () use ($sources, $data, &$created) {
            foreach ($sources as $src) {
                $exists = Timetable::query()
                    ->whereDate('week_start', $data['to_week'])
                    ->where('degree_id', $src->degree_id)
                    ->where('group_id', $src->group_id)
                    ->where('subject_id', $src->subject_id)
                    ->where('teacher_id', $src->teacher_id)
                    ->where('day_of_week', $src->day_of_week)
                    ->where('start_time', $src->start_time)
                    ->where('end_time', $src->end_time)
                    ->exists();

                if ($exists) {
                    continue;
                }

                Timetable::create([
                    'degree_id'   => $src->degree_id,
                    'group_id'    => $src->group_id,
                    'subject_id'  => $src->subject_id,
                    'teacher_id'  => $src->teacher_id,
                    'room_id'     => $src->room_id,
                    'day_of_week' => $src->day_of_week,
                    'period'      => $src->period,
                    'start_time'  => $src->start_time,
                    'end_time'    => $src->end_time,
                    'title'       => $src->title,
                    'week_start'  => $data['to_week'],
                ]);
                $created++;
            }
        });

        return response()->json([
            'ok'      => true,
            'created' => $created,
            'message' => $created > 0
                ? "{$created} séance(s) dupliquée(s) vers la semaine du {$data['to_week']}."
                : 'Toutes les séances existent déjà pour la semaine cible.',
        ]);
    }

    public function student(Request $req)
    {
        $user = $req->user();

        $degreeId = $user->degree_id;
        if (!$degreeId) {
            return response()->json([
                'data'    => [],
                'message' => 'Student has no assigned degree',
            ]);
        }

        $groupIds = collect([$user->group_id])
            ->merge($user->groups()->pluck('groups.id'))
            ->filter()
            ->map(fn ($id) => (int) $id)
            ->unique()
            ->values()
            ->all();

        $q = Timetable::query()
            ->with(['subject:id,name', 'teacher:id,firstname,lastname', 'room:id,name', 'degree:id,name,slug'])
            ->where('degree_id', $degreeId);

        if (!empty($groupIds)) {
            $q->where(function ($qq) use ($groupIds) {
                $qq->whereNull('group_id')
                    ->orWhereIn('group_id', $groupIds);
            });
        } else {
            $q->whereNull('group_id');
        }

        if ($req->filled('week_start')) {
            $weekStart = $req->query('week_start');
            $q->where(function ($qq) use ($weekStart) {
                $qq->whereDate('week_start', $weekStart)
                    ->orWhereNull('week_start');
            });
        }

        return TimetableResource::collection(
            $q->orderBy('day_of_week')
                ->orderByRaw('CASE WHEN start_time IS NULL THEN 1 ELSE 0 END')
                ->orderBy('start_time')
                ->paginate(100)
        );
    }

    public function teacher(Request $req)
    {
        $user = $req->user();

        // Teachers can ONLY view their own timetable (prevent ?teacher_id= IDOR)
        $teacherId = $user->isAdminOrSuperAdmin()
            ? (int) ($req->query('teacher_id') ?: $user->id)
            : $user->id;

        $q = Timetable::query()
            ->with(['subject:id,name', 'teacher:id,firstname,lastname', 'room:id,name', 'group:id,name,slug', 'degree:id,name,slug'])
            ->where('teacher_id', $teacherId);

        if ($req->filled('week_start')) {
            $weekStart = $req->query('week_start');
            $q->where(function ($qq) use ($weekStart) {
                $qq->whereDate('week_start', $weekStart)
                    ->orWhereNull('week_start');
            });
        }

        $dow = $req->query('day_of_week') ?? $req->query('day');
        if ($dow) {
            $q->where('day_of_week', (int) $dow);
        }

        return TimetableResource::collection(
            $q->orderBy('day_of_week')
                ->orderByRaw('CASE WHEN start_time IS NULL THEN 1 ELSE 0 END')
                ->orderBy('start_time')
                ->paginate(100)
        );
    }

    public function parent(Request $req)
    {
        $parent = $req->user();

        if ($req->filled('child_id')) {
            $child = $parent->children()->whereKey((int) $req->query('child_id'))->first();
            if (!$child) {
                return response()->json(['message' => 'Enfant non autorisé.'], 403);
            }
        } else {
            $child = $parent->children()->first();
        }

        if (!$child) {
            return response()->json([
                'data'    => [],
                'message' => 'Parent has no linked child',
            ]);
        }

        $degreeId = $child->degree_id;
        if (!$degreeId) {
            return response()->json([
                'data'    => [],
                'message' => 'Child has no assigned degree',
            ]);
        }

        $groupIds = collect([$child->group_id])
            ->merge($child->groups()->pluck('groups.id'))
            ->filter()
            ->map(fn ($id) => (int) $id)
            ->unique()
            ->values()
            ->all();

        $q = Timetable::query()
            ->with(['subject:id,name', 'teacher:id,firstname,lastname', 'room:id,name', 'degree:id,name,slug'])
            ->where('degree_id', $degreeId);

        if (!empty($groupIds)) {
            $q->where(function ($qq) use ($groupIds) {
                $qq->whereNull('group_id')
                    ->orWhereIn('group_id', $groupIds);
            });
        } else {
            $q->whereNull('group_id');
        }

        if ($req->filled('week_start')) {
            $weekStart = $req->query('week_start');
            $q->where(function ($qq) use ($weekStart) {
                $qq->whereDate('week_start', $weekStart)
                    ->orWhereNull('week_start');
            });
        }

        return TimetableResource::collection(
            $q->orderBy('day_of_week')
                ->orderByRaw('CASE WHEN start_time IS NULL THEN 1 ELSE 0 END')
                ->orderBy('start_time')
                ->paginate(100)
        );
    }

    private function normalizedPayload(array $in): array
    {
        $out = $in;

        if (!empty($in['day']) && empty($in['day_of_week'])) {
            $out['day_of_week'] = (int) $in['day'];
        }
        unset($out['day']);

        if (!empty($in['hour_from'])) {
            $out['start_time'] = $this->hhmm($in['hour_from']);
        }
        if (!empty($in['hour_to'])) {
            $out['end_time'] = $this->hhmm($in['hour_to']);
        }

        if (!empty($out['start_time'])) {
            $out['start_time'] = $this->hhmm($out['start_time']);
        }
        if (!empty($out['end_time'])) {
            $out['end_time'] = $this->hhmm($out['end_time']);
        }

        return $out;
    }

    private function hhmm(string $v): string
    {
        if (preg_match('/^\s*(\d{1,2}):(\d{2})(?::\d{2})?\s*$/', $v, $m)) {
            $h = str_pad((string) ((int) $m[1]), 2, '0', STR_PAD_LEFT);
            $i = $m[2];
            return "$h:$i";
        }
        return $v;
    }

    private function toHMS(?string $v): ?string
    {
        if (!$v) {
            return null;
        }
        if (preg_match('/^\s*(\d{1,2}):(\d{2})(?::(\d{2}))?\s*$/', $v, $m)) {
            $h = str_pad((string) ((int) $m[1]), 2, '0', STR_PAD_LEFT);
            $i = str_pad((string) ((int) $m[2]), 2, '0', STR_PAD_LEFT);
            $s = isset($m[3]) ? str_pad((string) ((int) $m[3]), 2, '0', STR_PAD_LEFT) : '00';
            return "$h:$i:$s";
        }
        return $v;
    }
}
