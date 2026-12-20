<?php

namespace App\Http\Controllers\Api\Info;

use App\Http\Controllers\Controller;
use App\Models\Degree;
use App\Models\Group;
use App\Models\User;
use App\Services\InformatiqueAccess;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class InfoAccessController extends Controller
{
    /**
     * Check whether the authenticated user has access to Espace Informatique & Académie Pratique
     * so the frontend sidebar & route guards can adapt cleanly.
     */
    public function __invoke(Request $request): JsonResponse
    {
        $user = $request->user();
        $role = InformatiqueAccess::roleFor($user);

        return response()->json([
            'allowed'                 => $role !== null,
            'can_access_informatique' => $role !== null,
            'role'                    => $role, // 'teacher' | 'student' | 'admin_readonly' | null
            'read_only'               => $role === 'admin_readonly',
        ]);
    }

    /**
     * Admin / Informatique Teacher: list groups, students, and (for Admin) teachers
     * to grant or revoke `has_informatique_access` in 1 click.
     */
    public function manage(Request $request): JsonResponse
    {
        $actor = $request->user();
        $degreeId = $request->filled('degree_id') ? $request->integer('degree_id') : null;
        $groupId  = $request->filled('group_id') ? $request->integer('group_id') : null;
        $search   = trim((string) $request->query('q', ''));

        $degrees = Degree::orderBy('name')->get(['id', 'name', 'slug']);

        // Groups with total approved students vs enabled Informatique students
        $groups = Group::query()
            ->with('degree:id,name,slug')
            ->when($degreeId, fn ($q) => $q->where('degree_id', $degreeId))
            ->orderBy('degree_id')
            ->orderBy('name')
            ->get(['id', 'degree_id', 'name', 'slug', 'max_capacity'])
            ->map(function (Group $group) {
                $base = User::query()
                    ->where('is_approved', true)
                    ->where(function (Builder $q) {
                        $q->where('role', 'student')
                            ->orWhereHas('roles', fn ($r) => $r->where('name', 'student'));
                    })
                    ->where(function (Builder $q) use ($group) {
                        $q->where('group_id', $group->id)
                            ->orWhereHas('groups', fn ($g) => $g->where('groups.id', $group->id));
                    });

                $total = (clone $base)->count();
                $enabled = (clone $base)->where('has_informatique_access', true)->count();

                return [
                    'id'              => $group->id,
                    'degree_id'       => $group->degree_id,
                    'degree_name'     => $group->degree?->name,
                    'name'            => $group->name,
                    'students_count'  => $total,
                    'enabled_count'   => $enabled,
                    'all_enabled'     => $total > 0 && $enabled === $total,
                ];
            })
            ->values();

        // Students list (approved students, filterable by degree, group, search)
        $studentsQuery = User::query()
            ->where('is_approved', true)
            ->where(function (Builder $q) {
                $q->where('role', 'student')
                    ->orWhereHas('roles', fn ($r) => $r->where('name', 'student'));
            })
            ->with(['degree:id,name,slug', 'groups:id,name,degree_id'])
            ->orderByDesc('has_informatique_access')
            ->orderBy('lastname')
            ->orderBy('firstname');

        if ($degreeId) {
            $studentsQuery->where('degree_id', $degreeId);
        }
        if ($groupId) {
            $studentsQuery->where(function (Builder $q) use ($groupId) {
                $q->where('group_id', $groupId)
                    ->orWhereHas('groups', fn ($g) => $g->where('groups.id', $groupId));
            });
        }
        if ($search !== '') {
            $like = '%' . addcslashes(mb_strtolower($search), '%_\\') . '%';
            $studentsQuery->where(function (Builder $q) use ($like) {
                $q->whereRaw('LOWER(firstname) LIKE ?', [$like])
                    ->orWhereRaw('LOWER(lastname) LIKE ?', [$like])
                    ->orWhereRaw('LOWER(email) LIKE ?', [$like]);
            });
        }

        $students = $studentsQuery
            ->limit(200)
            ->get(['id', 'firstname', 'lastname', 'email', 'degree_id', 'group_id', 'has_informatique_access', 'academy_xp_points'])
            ->map(function (User $s) {
                $g = $s->groups->firstWhere('id', $s->group_id) ?? $s->groups->first();
                return [
                    'id'                      => $s->id,
                    'full_name'               => trim("{$s->lastname} {$s->firstname}"),
                    'email'                   => $s->email,
                    'degree_id'               => $s->degree_id ? (int) $s->degree_id : null,
                    'degree_name'             => $s->degree?->name,
                    'group_id'                => $g ? (int) $g->id : ($s->group_id ? (int) $s->group_id : null),
                    'group_name'              => $g?->name,
                    'has_informatique_access' => (bool) $s->has_informatique_access,
                    'academy_xp_points'       => (int) ($s->academy_xp_points ?? 0),
                ];
            })
            ->values();

        // Teachers list (only Admins can grant/revoke Informatique access to teachers)
        $teachers = [];
        if ($actor->isAdminOrSuperAdmin()) {
            $infoSubjectIds = InformatiqueAccess::subjectIds();
            $teachers = User::query()
                ->where(function (Builder $q) {
                    $q->where('role', 'teacher')
                        ->orWhereHas('roles', fn ($r) => $r->where('name', 'teacher'));
                })
                ->with('subject:id,name,code')
                ->orderBy('lastname')
                ->orderBy('firstname')
                ->get(['id', 'firstname', 'lastname', 'email', 'subject_id', 'has_informatique_access'])
                ->map(function (User $t) use ($infoSubjectIds) {
                    $viaSubject = $t->subject_id !== null && in_array((int) $t->subject_id, $infoSubjectIds, true);
                    return [
                        'id'                      => $t->id,
                        'full_name'               => trim("{$t->lastname} {$t->firstname}"),
                        'email'                   => $t->email,
                        'subject_name'            => $t->subject?->name,
                        'via_informatique_subject' => $viaSubject,
                        'has_informatique_access' => (bool) $t->has_informatique_access,
                        'effective_access'        => InformatiqueAccess::isInformatiqueTeacher($t),
                    ];
                })
                ->values();
        }

        return response()->json([
            'can_manage_teachers' => $actor->isAdminOrSuperAdmin(),
            'degrees'             => $degrees,
            'groups'              => $groups,
            'students'            => $students,
            'teachers'            => $teachers,
        ]);
    }

    /**
     * Admin / Informatique Teacher: toggle `has_informatique_access` for an individual student (or teacher if Admin).
     */
    public function toggleUser(Request $request, User $user): JsonResponse
    {
        $actor = $request->user();
        $data = $request->validate([
            'has_informatique_access' => ['required', 'boolean'],
        ]);

        if ($user->isAdminOrSuperAdmin()) {
            return response()->json([
                'message' => "L'accès administrateur est toujours actif.",
            ], 422);
        }

        if ($user->isTeacher() && !$actor->isAdminOrSuperAdmin()) {
            return response()->json([
                'message' => "Seul un administrateur peut modifier l'accès Informatique d'un enseignant.",
            ], 403);
        }

        if (!$user->isStudent() && !$user->isTeacher()) {
            return response()->json([
                'message' => "L'accès Informatique ne peut être attribué qu'aux élèves ou aux enseignants.",
            ], 422);
        }

        $enabled = (bool) $data['has_informatique_access'];
        $user->forceFill(['has_informatique_access' => $enabled])->save();

        return response()->json([
            'message' => $enabled
                ? "Accès Informatique & Académie activé pour {$user->full_name}."
                : "Accès Informatique & Académie retiré pour {$user->full_name}.",
            'data' => [
                'id'                      => $user->id,
                'has_informatique_access' => (bool) $user->has_informatique_access,
                'can_access_informatique' => InformatiqueAccess::canAccess($user->fresh()),
            ],
        ]);
    }

    /**
     * Admin / Informatique Teacher: toggle `has_informatique_access` for all approved students in a group.
     */
    public function toggleGroup(Request $request, Group $group): JsonResponse
    {
        $data = $request->validate([
            'has_informatique_access' => ['required', 'boolean'],
        ]);

        $enabled = (bool) $data['has_informatique_access'];

        $updatedCount = DB::transaction(function () use ($group, $enabled): int {
            $studentIds = User::query()
                ->where('is_approved', true)
                ->where(function (Builder $q) {
                    $q->where('role', 'student')
                        ->orWhereHas('roles', fn ($r) => $r->where('name', 'student'));
                })
                ->where(function (Builder $q) use ($group) {
                    $q->where('group_id', $group->id)
                        ->orWhereHas('groups', fn ($g) => $g->where('groups.id', $group->id));
                })
                ->pluck('id')
                ->all();

            if (empty($studentIds)) {
                return 0;
            }

            return User::query()
                ->whereIn('id', $studentIds)
                ->update(['has_informatique_access' => $enabled]);
        });

        return response()->json([
            'message' => $enabled
                ? "Accès Informatique activé pour {$updatedCount} élève(s) du groupe {$group->name}."
                : "Accès Informatique désactivé pour {$updatedCount} élève(s) du groupe {$group->name}.",
            'data' => [
                'group_id'                => $group->id,
                'updated_count'           => $updatedCount,
                'has_informatique_access' => $enabled,
            ],
        ]);
    }
}
