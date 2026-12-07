<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

class AdminUserCrudController extends Controller
{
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
        $data = $r->validate([
            'firstname' => ['required', 'string', 'max:100'],
            'lastname'  => ['required', 'string', 'max:100'],
            'email'     => ['required', 'email', 'max:190', 'unique:users,email'],
            'password'  => ['required', 'string', 'min:8'],
        ]);

        $user = User::create([
            'firstname' => $data['firstname'],
            'lastname'  => $data['lastname'],
            'email'     => $data['email'],
            'password'  => Hash::make($data['password']),
        ]);

        $user->syncRoleEverywhere('admin');

        return response()->json(['data' => $user], 201);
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

        $data = $r->validate([
            'firstname' => ['sometimes', 'required', 'string', 'max:100'],
            'lastname'  => ['sometimes', 'required', 'string', 'max:100'],
            'email'     => [
                'sometimes', 'required', 'email', 'max:190',
                Rule::unique('users', 'email')->ignore($user->id),
            ],
            'password'  => ['sometimes', 'nullable', 'string', 'min:8'],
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
        if (array_key_exists('password', $data) && !empty($data['password'])) {
            $user->password = Hash::make($data['password']);
        }

        $user->save();

        return response()->json(['data' => $user]);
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
