<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Group;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class GroupController extends Controller
{
    public function index(Request $request)
    {
        $query = Group::query()
            ->with([
                'degree:id,name,slug',
                'students:id,firstname,lastname,email,degree_id,group_id',
                'students.degree:id,name,slug',
                'teachers:id,firstname,lastname,email,subject_id',
            ])
            ->orderBy('degree_id')
            ->orderBy('name');

        if ($request->filled('degree_id')) {
            $query->where('degree_id', $request->integer('degree_id'));
        }

        return response()->json($query->get());
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'degree_id'    => ['required', 'integer', 'exists:degrees,id'],
            'name'         => ['required', 'string', 'max:255'],
            'slug'         => ['nullable', 'string', 'max:255', 'unique:groups,slug'],
            'description'  => ['nullable', 'string', 'max:500'],
            'max_capacity' => ['nullable', 'integer', 'min:1', 'max:500'],
        ]);

        if (empty($data['slug'])) {
            $base = Str::slug($data['name'] . '-' . $data['degree_id']);
            $slug = $base ?: ('groupe-' . Str::lower(Str::random(5)));
            $suffix = 1;
            while (Group::where('slug', $slug)->exists()) {
                $slug = $base . '-' . (++$suffix);
            }
            $data['slug'] = $slug;
        }

        $group = Group::create([
            'degree_id'    => (int) $data['degree_id'],
            'name'         => trim($data['name']),
            'slug'         => $data['slug'],
            'description'  => $data['description'] ?? null,
            'max_capacity' => array_key_exists('max_capacity', $data) && $data['max_capacity'] !== null
                ? (int) $data['max_capacity']
                : null,
        ]);

        return response()->json(
            $group->load(['degree:id,name,slug', 'students:id,firstname,lastname,email,degree_id,group_id']),
            201
        );
    }

    public function show(Group $group)
    {
        return response()->json($group->load([
            'degree:id,name,slug',
            'students:id,firstname,lastname,email,degree_id,group_id',
            'students.degree:id,name,slug',
            'teachers:id,firstname,lastname,email,subject_id',
        ]));
    }

    public function update(Request $request, Group $group)
    {
        $data = $request->validate([
            'degree_id'    => ['required', 'integer', 'exists:degrees,id'],
            'name'         => ['required', 'string', 'max:255'],
            'slug'         => ['required', 'string', 'max:255', 'unique:groups,slug,' . $group->id],
            'description'  => ['nullable', 'string', 'max:500'],
            'max_capacity' => ['nullable', 'integer', 'min:1', 'max:500'],
        ]);

        $group->update([
            'degree_id'    => (int) $data['degree_id'],
            'name'         => trim($data['name']),
            'slug'         => $data['slug'],
            'description'  => $data['description'] ?? null,
            'max_capacity' => array_key_exists('max_capacity', $data) && $data['max_capacity'] !== null
                ? (int) $data['max_capacity']
                : null,
        ]);

        return response()->json(
            $group->fresh()->load(['degree:id,name,slug', 'students:id,firstname,lastname,email,degree_id,group_id'])
        );
    }

    public function destroy(Group $group)
    {
        DB::transaction(function () use ($group) {
            User::query()
                ->where('group_id', $group->id)
                ->update(['group_id' => null]);

            $group->students()->detach();
            $group->teachers()->detach();
            $group->delete();
        });

        return response()->json(['success' => true]);
    }

    /**
     * Admin: assign/move a student to a group of the SAME degree (used by drag-and-drop & selectors).
     * Respects `max_capacity` only when explicitly configured on the group (null = unlimited class group).
     */
    public function assign(Request $request, Group $group)
    {
        $data = $request->validate([
            'student_id' => ['required', 'integer', 'exists:users,id'],
        ]);

        DB::transaction(function () use ($group, $data) {
            /** @var Group $lockedGroup */
            $lockedGroup = Group::query()->whereKey($group->id)->lockForUpdate()->firstOrFail();
            /** @var User $student */
            $student = User::query()->whereKey((int) $data['student_id'])->lockForUpdate()->firstOrFail();

            if (!$student->isStudent()) {
                throw ValidationException::withMessages([
                    'student_id' => ["L'utilisateur sélectionné n'est pas un étudiant."],
                ]);
            }

            if ((int) $student->degree_id !== (int) $lockedGroup->degree_id) {
                throw ValidationException::withMessages([
                    'student_id' => ["Impossible d'affecter cet étudiant : il n'appartient pas au même niveau que ce groupe."],
                ]);
            }

            $alreadyInGroup = DB::table('group_user')
                ->where('group_id', $lockedGroup->id)
                ->where('user_id', $student->id)
                ->exists();

            if (!$alreadyInGroup && $lockedGroup->max_capacity !== null && (int) $lockedGroup->max_capacity > 0) {
                $currentCount = DB::table('group_user')
                    ->where('group_id', $lockedGroup->id)
                    ->where('role', 'student')
                    ->count();

                if ($currentCount >= (int) $lockedGroup->max_capacity) {
                    throw ValidationException::withMessages([
                        'group_id' => ["Le groupe « {$lockedGroup->name} » a atteint sa capacité maximale de {$lockedGroup->max_capacity} étudiants."],
                    ]);
                }
            }

            // Detach from any other group in the same degree (clean drag-and-drop transfer)
            $sameDegreeGroupIds = Group::query()
                ->where('degree_id', $lockedGroup->degree_id)
                ->pluck('id')
                ->all();

            if (!empty($sameDegreeGroupIds)) {
                $student->groups()->detach($sameDegreeGroupIds);
            }

            $lockedGroup->students()->syncWithoutDetaching([
                $student->id => ['role' => 'student'],
            ]);

            $student->forceFill(['group_id' => $lockedGroup->id])->save();
        });

        return response()->json([
            'success' => true,
            'message' => 'Étudiant affecté au groupe avec succès.',
        ]);
    }

    /**
     * Admin: remove a student from a group (drag-and-drop back to "Sans groupe").
     */
    public function unassign(Group $group, User $student)
    {
        DB::transaction(function () use ($group, $student) {
            $group->students()->detach($student->id);

            if ((int) $student->group_id === (int) $group->id) {
                $fallbackGroupId = $student->groups()->value('groups.id');
                $student->forceFill(['group_id' => $fallbackGroupId ?: null])->save();
            }
        });

        return response()->json([
            'success' => true,
            'message' => 'Étudiant retiré du groupe.',
        ]);
    }
}
