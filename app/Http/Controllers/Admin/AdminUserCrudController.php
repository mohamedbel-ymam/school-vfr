<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

class AdminUserCrudController extends Controller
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

    public function index(Request $r)
    {
        $perPage = max(1, min((int) $r->query('per_page', 15), 100));

        $query = User::query()->where(function ($sub) {
            try {
                $sub->role('admin')->orWhere('role', 'admin');
            } catch (\Throwable $e) {
                $sub->where('role', 'admin');
            }
        });

        if ($r->filled('q')) {
            $q = trim((string) $r->query('q', ''));
            $like = '%' . addcslashes($q, '%_\\') . '%';
            $query->where(function ($sub) use ($like) {
                $sub->where('firstname', 'like', $like)
                    ->orWhere('lastname', 'like', $like)
                    ->orWhere('email', 'like', $like);
            });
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

    public function store(Request $r)
    {
        if ($r->has('gender')) {
            $r->merge(['gender' => $this->normalizeGender($r->input('gender'))]);
        }

        $data = $r->validate([
            'firstname' => ['required', 'string', 'max:100'],
            'lastname'  => ['required', 'string', 'max:100'],
            'email'     => ['required', 'email', 'max:190', 'unique:users,email'],
            'password'  => ['required', 'string', 'min:8'],
            'gender'    => ['nullable', Rule::in(['m', 'f'])],
            'phone'     => ['nullable', 'string', 'max:50', 'unique:users,phone'],
        ]);

        $user = User::create([
            'firstname'       => $data['firstname'],
            'lastname'        => $data['lastname'],
            'email'           => $data['email'],
            'password'        => Hash::make($data['password']),
            'gender'          => $data['gender'] ?? 'm',
            'phone'           => $data['phone'] ?? null,
            'is_approved'     => true,
            'approval_status' => 'approved',
        ]);

        $user->syncRoleEverywhere('admin');

        return response()->json(['data' => $user, 'message' => 'Administrateur créé avec succès.'], 201);
    }

    public function show(User $user)
    {
        abort_unless($user->isAdminOrSuperAdmin(), 404);
        return response()->json(['data' => $user]);
    }

    public function update(Request $r, User $user)
    {
        // Only allow editing existing admin accounts (do NOT silently promote non-admins)
        abort_unless($user->isAdminOrSuperAdmin(), 403, 'Cet utilisateur n\'est pas un administrateur.');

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
            'firstname' => ['sometimes', 'required', 'string', 'max:100'],
            'lastname'  => ['sometimes', 'required', 'string', 'max:100'],
            'email'     => [
                'sometimes', 'required', 'email', 'max:190',
                Rule::unique('users', 'email')->ignore($user->id),
            ],
            'password'  => ['sometimes', 'nullable', 'string', 'min:8'],
            'gender'    => ['sometimes', 'nullable', Rule::in(['m', 'f'])],
            'phone'     => ['sometimes', 'nullable', 'string', 'max:50', Rule::unique('users', 'phone')->ignore($user->id)],
        ]);

        if (array_key_exists('firstname', $data)) {
            $user->firstname = $data['firstname'];
        }
        if (array_key_exists('lastname', $data)) {
            $user->lastname = $data['lastname'];
        }
        if (array_key_exists('email', $data)) {
            $user->email = $data['email'];
        }
        if (array_key_exists('gender', $data) && $data['gender'] !== null) {
            $user->gender = $data['gender'];
        }
        if (array_key_exists('phone', $data)) {
            $user->phone = $data['phone'];
        }
        if (array_key_exists('password', $data) && !empty($data['password'])) {
            $user->password = Hash::make($data['password']);
        }

        $user->save();

        return response()->json(['data' => $user, 'message' => 'Administrateur mis à jour avec succès.']);
    }

    public function destroy(Request $r, User $user)
    {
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
