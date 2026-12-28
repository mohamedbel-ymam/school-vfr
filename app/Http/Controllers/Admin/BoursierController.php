<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreBoursierRequest;
use App\Http\Requests\UpdateBoursierRequest;
use App\Models\BoursierProfile;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class BoursierController extends Controller
{
    private function normalizeGender($g): ?string
    {
        if ($g === null) return null;
        $v = mb_strtolower(trim((string) $g));
        if ($v === '') return null;
        return match ($v) {
            'm', 'male', 'masculin', 'homme', 'garcon', 'garçon' => 'm',
            'f', 'female', 'feminin', 'féminin', 'femme', 'fille' => 'f',
            default => null,
        };
    }

    /**
     * GET /api/admin/boursiers
     * Returns paginated list of boursier profiles + attached user.
     */
    public function index(Request $request)
    {
        $query = BoursierProfile::with('user')->latest();

        if ($search = $request->get('q')) {
            $query->whereHas('user', function ($q) use ($search) {
                $q->where(function ($sub) use ($search) {
                    $sub->where('firstname', 'like', '%' . $search . '%')
                        ->orWhere('lastname', 'like', '%' . $search . '%')
                        ->orWhere('email', 'like', '%' . $search . '%');
                });
            });
        }

        $perPage = max(1, min((int) $request->get('per_page', 15), 100));

        return response()->json($query->paginate($perPage));
    }

    /**
     * POST /api/admin/boursiers
     * Create new boursier user + profile
     */
    public function store(StoreBoursierRequest $request)
    {
        $data = $request->validated();

        [$user, $profile] = DB::transaction(function () use ($data) {
            $first = $data['first_name'] ?? $data['firstname'] ?? '';
            $last  = $data['last_name']  ?? $data['lastname']  ?? '';
            if (!$first && !empty($data['name'])) {
                $parts = explode(' ', trim($data['name']), 2);
                $first = $parts[0] ?? '';
                $last  = $parts[1] ?? ($parts[0] ?? '');
            }

            $user = User::create([
                'firstname'     => $first ?: 'Boursier',
                'lastname'      => $last ?: 'Etudiant',
                'email'         => $data['email'],
                'password'      => Hash::make($data['password']),
                'gender'        => $this->normalizeGender($data['gender'] ?? null) ?? 'm',
                'phone'         => $data['phone'] ?? null,
                'date_of_birth' => $data['date_of_birth'] ?? null,
            ]);

            $user->assignRole('boursier');

            $profile = BoursierProfile::create([
                'user_id'        => $user->id,
                'university'     => $data['university']     ?? null,
                'field_of_study' => $data['field_of_study'] ?? null,
                'start_year'     => $data['start_year']     ?? null,
                'duration_years' => $data['duration_years'] ?? 3,
                'status'         => 'active',
            ]);

            return [$user, $profile];
        });

        return response()->json(
            $profile->load('user'),
            201
        );
    }

    /**
     * GET /api/admin/boursiers/{boursier}
     */
    public function show(BoursierProfile $boursier)
    {
        return response()->json(
            $boursier->load('user', 'disbursements')
        );
    }

    /**
     * PUT /api/admin/boursiers/{boursier}
     */
    public function update(UpdateBoursierRequest $request, BoursierProfile $boursier)
    {
        $data = $request->validated();

        DB::transaction(function () use ($data, $boursier) {
            $profileData = [
                'university'     => $data['university']     ?? $boursier->university,
                'field_of_study' => $data['field_of_study'] ?? $boursier->field_of_study,
                'start_year'     => $data['start_year']     ?? $boursier->start_year,
                'duration_years' => $data['duration_years'] ?? $boursier->duration_years,
                'status'         => $data['status']         ?? $boursier->status,
            ];
            $boursier->update($profileData);

            $user = $boursier->user;

            if (isset($data['name'])) {
                $parts = explode(' ', trim($data['name']), 2);
                $user->firstname = $parts[0] ?? $user->firstname;
                if (isset($parts[1])) {
                    $user->lastname = $parts[1];
                }
            }
            if (isset($data['first_name'])) {
                $user->firstname = $data['first_name'];
            }
            if (isset($data['last_name'])) {
                $user->lastname = $data['last_name'];
            }
            if (isset($data['email'])) {
                $user->email = $data['email'];
            }
            if (array_key_exists('gender', $data)) {
                $normGender = $this->normalizeGender($data['gender']);
                if ($normGender !== null) {
                    $user->gender = $normGender;
                }
            }
            if (array_key_exists('phone', $data)) {
                $user->phone = $data['phone'] ?: null;
            }
            if (array_key_exists('date_of_birth', $data)) {
                $user->date_of_birth = $data['date_of_birth'] ?: null;
            }
            if (!empty($data['password'])) {
                $user->password = Hash::make($data['password']);
            }

            $user->save();
        });

        return response()->json($boursier->load('user'));
    }

    /**
     * DELETE /api/admin/boursiers/{boursier}
     * Deletes user and cascades profile + disbursements
     */
    public function destroy(BoursierProfile $boursier)
    {
        $user = $boursier->user;
        if ($user) {
            $user->delete();
        } else {
            $boursier->delete();
        }

        return response()->noContent();
    }
}
