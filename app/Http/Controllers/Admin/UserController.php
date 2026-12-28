<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\DegreeResolver;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

class UserController extends Controller
{
    private function normalizeGender($g): ?string
    {
        if ($g === null) {
            return null;
        }
        $v = mb_strtolower(trim((string) $g));
        if ($v === '') {
            return null;
        }
        return match ($v) {
            'm', 'male', 'masculin', 'homme', 'garcon', 'garçon', 'h' => 'm',
            'f', 'female', 'feminin', 'féminin', 'femme', 'fille'     => 'f',
            default                                                   => $v,
        };
    }

    private function normalizeRole(?string $r): ?string
    {
        if ($r === null) {
            return null;
        }
        $r = preg_replace('/\x{00A0}|\xC2\xA0/u', '', $r);
        $r = strtolower(trim((string) $r));

        return match ($r) {
            'élève', 'eleve'                  => 'student',
            'enseignant'                      => 'teacher',
            'administrateur', 'administrator' => 'admin',
            'parent', 'teacher', 'student', 'admin', 'boursier' => $r,
            default                           => $r,
        };
    }

    /** GET /admin/users */
    public function index(Request $r, DegreeResolver $resolver)
    {
        $perPage = max(1, min((int) $r->query('per_page', 15), 200));

        $query = User::query()
            ->with([
                'subject:id,name,code',
                'degree:id,name,slug',
                'parentUser:id,firstname,lastname,email,phone',
                'children:id,firstname,lastname,student_parent_id,degree_id',
                'children.degree:id,name',
                'groups:id,name,slug,degree_id',
            ])
            ->withCount('children')
            ->select([
                'id', 'firstname', 'lastname', 'email', 'phone',
                'gender', 'date_of_birth', 'blood_type', 'address',
                'role',
                'degree_id', 'subject_id', 'student_parent_id', 'group_id',
                'avatar_status', 'avatar_url',
                'created_at', 'updated_at',
            ]);

        if ($r->filled('role')) {
            $role = $this->normalizeRole((string) ($r->input('role') ?? $r->query('role')));
            if (in_array($role, ['student', 'teacher', 'parent', 'admin', 'boursier'], true)) {
                $query->where(function ($sub) use ($role) {
                    try {
                        $sub->role($role)->orWhere('role', $role);
                    } catch (\Throwable $e) {
                        $sub->where('role', $role);
                    }
                });
            } else {
                return response()->json([
                    'data' => [],
                    'meta' => ['current_page' => 1, 'last_page' => 1, 'per_page' => $perPage, 'total' => 0],
                ]);
            }
        }

        if ($r->filled('degree_id')) {
            $query->where('degree_id', $r->integer('degree_id'));
        } elseif ($r->filled('degree')) {
            $degreeId = $resolver->resolveToId($r->query('degree'));
            if ($degreeId) {
                $query->where('degree_id', $degreeId);
            } else {
                return response()->json([
                    'data' => [],
                    'meta' => ['current_page' => 1, 'last_page' => 1, 'per_page' => $perPage, 'total' => 0],
                ]);
            }
        }

        if ($r->filled('subject_id')) {
            $query->where('subject_id', $r->integer('subject_id'));
        }

        if ($r->filled('gender') && in_array($r->query('gender'), ['m', 'f'], true)) {
            $query->where('gender', $r->query('gender'));
        }

        if ($r->filled('q')) {
            $q = trim((string) $r->query('q', ''));
            if ($q !== '') {
                $like = '%' . addcslashes($q, '%_\\') . '%';
                $query->where(function ($sub) use ($like) {
                    $sub->where('firstname', 'like', $like)
                        ->orWhere('lastname', 'like', $like)
                        ->orWhere('email', 'like', $like)
                        ->orWhere('phone', 'like', $like);
                });
            }
        }

        $page = $query->orderByDesc('id')->paginate($perPage);

        return response()->json([
            'data' => $page->items(),
            'meta' => [
                'current_page' => $page->currentPage(),
                'last_page'    => $page->lastPage(),
                'per_page'     => $page->perPage(),
                'total'        => $page->total(),
            ],
        ]);
    }

    /** POST /admin/users */
    public function store(Request $r, DegreeResolver $resolver)
    {
        if ($r->has('gender')) {
            $r->merge(['gender' => $this->normalizeGender($r->input('gender'))]);
        }

        $data = $r->validate([
            'firstname'         => ['required', 'string', 'max:255'],
            'lastname'          => ['required', 'string', 'max:255'],
            'email'             => ['required', 'email', 'unique:users,email'],
            'password'          => ['required', 'string', 'min:8'],
            'role'              => ['required', 'string'],
            'address'           => ['nullable', 'string', 'max:255'],
            'phone'             => ['nullable', 'string', 'max:50', 'unique:users,phone'],
            'gender'            => ['nullable', Rule::in(['m', 'f'])],
            'blood_type'        => ['nullable', 'string', 'max:10'],
            'date_of_birth'     => ['nullable', 'date'],
            'degree_id'         => ['nullable', 'exists:degrees,id'],
            'group_id'          => ['nullable', 'exists:groups,id'],
            'subject_id'        => ['nullable', 'exists:subjects,id'],
            'student_parent_id' => ['nullable', 'exists:users,id'],
        ]);

        if (empty($data['gender'])) {
            $data['gender'] = 'm';
        }

        $normalizedRole = $this->normalizeRole($data['role']);
        if (!in_array($normalizedRole, ['student', 'teacher', 'parent', 'admin'], true)) {
            return response()->json([
                'message' => 'Rôle invalide. Utilisez: élève, enseignant, parent, admin.',
            ], 422);
        }
        unset($data['role']);

        $degreeInput = $r->input('degree', null);
        if ($degreeInput !== null && $degreeInput !== '') {
            $resolvedId = $resolver->resolveToId($degreeInput);
            if (!$resolvedId) {
                return response()->json(['message' => 'Degree invalide (id/slug/alias).'], 422);
            }
            $data['degree_id'] = $resolvedId;
        }

        if ($normalizedRole === 'teacher') {
            $r->validate(['subject_id' => ['required', 'exists:subjects,id']]);
        }
        if ($normalizedRole === 'student') {
            $r->validate(['degree_id' => ['required', 'exists:degrees,id']]);
        }

        $data['password'] = Hash::make($data['password']);
        $data['is_approved'] = true;
        $data['approval_status'] = 'approved';

        $user = User::create($data);
        $user->syncRoleEverywhere($normalizedRole);
        if (!empty($data['group_id'])) {
            $user->groups()->syncWithoutDetaching([(int) $data['group_id']]);
        }
        $user->load([
            'subject:id,name',
            'degree:id,name,slug',
            'parentUser:id,firstname,lastname',
        ]);

        return response()->json(['data' => $user, 'message' => 'Utilisateur créé avec succès.'], 201);
    }

    /** GET /admin/users/{id} */
    public function show($id)
    {
        $user = User::with([
            'subject:id,name',
            'degree:id,name,slug',
            'parentUser:id,firstname,lastname',
        ])->findOrFail($id);

        return response()->json(['data' => $user]);
    }

    /** PUT/PATCH /admin/users/{id} */
    public function update(Request $r, $id, DegreeResolver $resolver)
    {
        $user = User::findOrFail($id);

        // Prevent regular admins from modifying a superadmin account
        if ($user->isSuperAdmin() && !$r->user()->isSuperAdmin()) {
            return response()->json(['message' => 'Action interdite sur un compte super-administrateur.'], 403);
        }

        if ($r->has('gender')) {
            $r->merge(['gender' => $this->normalizeGender($r->input('gender'))]);
        }
        if ($r->has('password') && trim((string) $r->input('password')) === '') {
            $r->merge(['password' => null]);
        }
        if ($r->has('phone') && trim((string) $r->input('phone')) === '') {
            $r->merge(['phone' => null]);
        }

        $data = $r->validate([
            'firstname'         => ['sometimes', 'string', 'max:255'],
            'lastname'          => ['sometimes', 'string', 'max:255'],
            'email'             => ['sometimes', 'email', Rule::unique('users', 'email')->ignore($user->id)],
            'password'          => ['sometimes', 'nullable', 'string', 'min:8'],
            'role'              => ['sometimes', 'string'],
            'address'           => ['nullable', 'string', 'max:255'],
            'phone'             => ['nullable', 'string', 'max:50', Rule::unique('users', 'phone')->ignore($user->id)],
            'gender'            => ['sometimes', 'nullable', Rule::in(['m', 'f'])],
            'blood_type'        => ['nullable', 'string', 'max:10'],
            'date_of_birth'     => ['nullable', 'date'],
            'degree_id'         => ['nullable', 'exists:degrees,id'],
            'group_id'          => ['nullable', 'exists:groups,id'],
            'subject_id'        => ['nullable', 'exists:subjects,id'],
            'student_parent_id' => ['nullable', 'exists:users,id'],
        ]);

        if (array_key_exists('gender', $data) && $data['gender'] === null) {
            unset($data['gender']);
        }

        $newRole = null;
        if (array_key_exists('role', $data)) {
            $newRole = $this->normalizeRole($data['role']);
            if (!in_array($newRole, ['student', 'teacher', 'parent', 'admin'], true)) {
                return response()->json(['message' => 'Rôle invalide.'], 422);
            }
            unset($data['role']);
        }

        if ($r->filled('degree')) {
            $resolvedId = $resolver->resolveToId($r->input('degree'));
            if (!$resolvedId) {
                return response()->json(['message' => 'Degree invalide (id/slug/alias).'], 422);
            }
            $data['degree_id'] = $resolvedId;
        }

        if (array_key_exists('password', $data)) {
            if (!empty($data['password'])) {
                $data['password'] = Hash::make($data['password']);
            } else {
                unset($data['password']);
            }
        }

        $effectiveRole = $newRole ?? (
            is_string($user->role) ? $user->role :
            (method_exists($user->role, 'value') ? $user->role->value : (string) $user->role)
        );

        if ($effectiveRole === 'teacher' && array_key_exists('subject_id', $data) && empty($data['subject_id']) && !$user->subject_id) {
            return response()->json(['errors' => ['subject_id' => ['Subject is required for teachers.']]], 422);
        }
        if ($effectiveRole === 'student' && array_key_exists('degree_id', $data) && empty($data['degree_id']) && !$user->degree_id) {
            return response()->json(['errors' => ['degree_id' => ['Degree is required for students.']]], 422);
        }

        $user->update($data);

        if ($newRole !== null) {
            $user->syncRoleEverywhere($newRole);
        }

        $user->load(['subject:id,name', 'degree:id,name,slug', 'parentUser:id,firstname,lastname']);

        return response()->json([
            'data'    => $user,
            'message' => 'Utilisateur mis à jour avec succès.',
        ]);
    }

    /** POST /admin/users/bulk-gender */
    public function bulkUpdateGender(Request $r)
    {
        if ($r->has('gender')) {
            $r->merge(['gender' => $this->normalizeGender($r->input('gender'))]);
        }

        $validated = $r->validate([
            'user_ids'   => ['required', 'array', 'min:1'],
            'user_ids.*' => ['integer', 'exists:users,id'],
            'gender'     => ['required', Rule::in(['m', 'f'])],
        ]);

        $query = User::whereIn('id', $validated['user_ids']);
        if (!$r->user()->isSuperAdmin()) {
            $query->where('role', '!=', 'superadmin');
        }

        $updated = $query->update(['gender' => $validated['gender']]);

        return response()->json([
            'updated' => $updated,
            'gender'  => $validated['gender'],
            'message' => $updated . ' utilisateur(s) mis à jour (' . ($validated['gender'] === 'f' ? 'Féminin' : 'Masculin') . ').',
        ]);
    }

    /** DELETE /admin/users/{id} */
    public function destroy(Request $r, $id)
    {
        $user = User::findOrFail($id);

        if ((int) $r->user()->id === (int) $user->id) {
            return response()->json(['message' => 'Vous ne pouvez pas supprimer votre propre compte.'], 422);
        }

        if ($user->isSuperAdmin() && !$r->user()->isSuperAdmin()) {
            return response()->json(['message' => 'Action interdite sur un compte super-administrateur.'], 403);
        }

        $user->delete();

        return response()->noContent();
    }
}
