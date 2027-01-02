<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\HasApiTokens;
use Spatie\Permission\Traits\HasRoles;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable, HasRoles;

    /**
     * Spatie guard
     */
    protected $guard_name = 'web';

    /**
     * Per-request cache of assigned degree IDs for teachers.
     *
     * @var array<int>|null
     */
    private ?array $cachedAssignedDegreeIds = null;

    /* -----------------------------------------------------------------
     | Mass assignment / Hidden / Casts
     |-----------------------------------------------------------------*/

    protected $fillable = [
        'firstname',
        'lastname',
        'date_of_birth',
        'gender',
        'blood_type',
        'address',
        'phone',
        'email',
        'password',

        'degree_id',
        'subject_id',
        'student_parent_id',
        'group_id',
    ];

    protected $hidden = [
        'password',
        'remember_token',
        'avatar_pending_url',
        'avatar_reviewed_at',
        'avatar_reviewed_by',
        'avatar_url',
    ];

    protected $casts = [
        'email_verified_at'       => 'datetime',
        'password'                => 'hashed',
        'avatar_reviewed_at'      => 'datetime',
        'is_approved'             => 'boolean',
        'approved_at'             => 'datetime',
        'academy_xp_points'       => 'integer',
        'academy_restricted'      => 'boolean',
        'has_informatique_access' => 'boolean',
    ];

    /**
     * Appended attributes (SAFE — never fire lazy N+1 queries)
     */
    protected $appends = [
        'degree_slug',
        'degree_obj',
        'full_name',
        'name',
        'avatar_public_url',
    ];

    /* -----------------------------------------------------------------
     | Relationships
     |-----------------------------------------------------------------*/

    public function degree()
    {
        return $this->belongsTo(Degree::class);
    }

    public function subject()
    {
        return $this->belongsTo(Subject::class, 'subject_id');
    }

    // Parent / children (same users table)
    public function parentUser()
    {
        return $this->belongsTo(User::class, 'student_parent_id');
    }

    public function children()
    {
        return $this->hasMany(User::class, 'student_parent_id');
    }

    // Groups (pivot: group_user)
    public function groups()
    {
        return $this->belongsToMany(Group::class, 'group_user')
            ->withPivot('role')
            ->withTimestamps();
    }

    public function getAvatarPublicUrlAttribute(): ?string
    {
        if (($this->avatar_status ?? 'none') !== 'approved') {
            return null;
        }
        if (!$this->avatar_url) {
            return null;
        }

        if (preg_match('/^https?:\/\//', $this->avatar_url)) {
            return $this->avatar_url;
        }

        return Storage::disk('public')->url($this->avatar_url);
    }

    // Boursier
    public function boursierProfile()
    {
        return $this->hasOne(BoursierProfile::class, 'user_id');
    }

    // Web Push Subscriptions (PWA)
    public function pushSubscriptions()
    {
        return $this->hasMany(PushSubscription::class, 'user_id');
    }

    // Informatique session enrollments (approved enrollment required for Academy student access)
    public function infoSessionEnrollments()
    {
        return $this->hasMany(InfoSessionEnrollment::class, 'user_id');
    }

    // Academy XP-unlocked debugging guides & progressive task hints
    public function academyHelpUnlocks()
    {
        return $this->hasMany(AcademyStudentHelpUnlock::class, 'user_id');
    }

    /* -----------------------------------------------------------------
     | Accessors (SAFE — relationLoaded guarded to prevent N+1 queries)
     |-----------------------------------------------------------------*/

    public function getDegreeSlugAttribute(): ?string
    {
        if (!$this->relationLoaded('degree')) {
            return null;
        }

        return $this->getRelation('degree')?->slug;
    }

    public function getDegreeObjAttribute()
    {
        if (!$this->relationLoaded('degree')) {
            return null;
        }

        return $this->getRelation('degree');
    }

    public function getFullNameAttribute(): string
    {
        return trim("{$this->firstname} {$this->lastname}");
    }

    public function getNameAttribute(): string
    {
        return $this->full_name;
    }

    /* -----------------------------------------------------------------
     | Role & Scope Helpers (Spatie-first with legacy column fallback)
     |-----------------------------------------------------------------*/

    public function hasAnyRoleSafe(array $roles): bool
    {
        $normalized = array_map(fn ($r) => strtolower((string) $r), $roles);

        if (method_exists($this, 'hasAnyRole') && method_exists($this, 'getRoleNames')) {
            try {
                if ($this->hasAnyRole($normalized)) {
                    return true;
                }
                // If explicit Spatie roles exist for this user, trust Spatie as source of truth
                // and do NOT fall back to a potentially stale legacy `users.role` column.
                if ($this->getRoleNames()->isNotEmpty()) {
                    return false;
                }
            } catch (\Throwable $e) {
                // Fall back to column check only if Spatie tables are unavailable
            }
        }

        $colRole = $this->role instanceof \BackedEnum
            ? strtolower((string) $this->role->value)
            : strtolower((string) ($this->role ?? ''));

        return $colRole !== '' && in_array($colRole, $normalized, true);
    }

    public function isAdmin(): bool
    {
        return $this->hasAnyRoleSafe(['admin', 'superadmin']);
    }

    public function isAdminOrSuperAdmin(): bool
    {
        return $this->hasAnyRoleSafe(['admin', 'superadmin']);
    }

    public function isSuperAdmin(): bool
    {
        return $this->hasAnyRoleSafe(['superadmin']);
    }

    public function isTeacher(): bool
    {
        return $this->hasAnyRoleSafe(['teacher']);
    }

    public function isStudent(): bool
    {
        return $this->hasAnyRoleSafe(['student']);
    }

    public function isParent(): bool
    {
        return $this->hasAnyRoleSafe(['parent']);
    }

    /**
     * Synchronize both Spatie roles and the legacy `users.role` column.
     */
    public function syncRoleEverywhere(string $role): void
    {
        $role = strtolower(trim($role));

        $this->forceFill(['role' => $role])->save();

        if (method_exists($this, 'syncRoles')) {
            try {
                $this->syncRoles([$role]);
            } catch (\Throwable $e) {
                // Ignore if Spatie role record doesn't exist in minimal test setups
            }
        }
    }

    /**
     * Degrees (classes) explicitly assigned to this teacher via
     * timetables, monthly_subject_plans, group_user, or attendance_sessions.
     *
     * @return array<int>
     */
    public function assignedDegreeIds(): array
    {
        if ($this->cachedAssignedDegreeIds !== null) {
            return $this->cachedAssignedDegreeIds;
        }

        $ids = collect()
            ->merge(
                DB::table('timetables')
                    ->where('teacher_id', $this->id)
                    ->whereNotNull('degree_id')
                    ->pluck('degree_id')
            )
            ->merge(
                DB::table('monthly_subject_plans')
                    ->where('teacher_id', $this->id)
                    ->whereNotNull('degree_id')
                    ->pluck('degree_id')
            )
            ->merge(
                DB::table('group_user')
                    ->join('groups', 'groups.id', '=', 'group_user.group_id')
                    ->where('group_user.user_id', $this->id)
                    ->whereNotNull('groups.degree_id')
                    ->pluck('groups.degree_id')
            )
            ->merge(
                DB::table('attendance_sessions')
                    ->where('teacher_id', $this->id)
                    ->whereNotNull('degree_id')
                    ->pluck('degree_id')
            )
            ->map(fn ($id) => (int) $id)
            ->filter(fn ($id) => $id > 0)
            ->unique()
            ->values()
            ->all();

        return $this->cachedAssignedDegreeIds = $ids;
    }

    /**
     * Determine whether this user can access/modify a given degree (class).
     */
    public function canAccessDegree(int $degreeId): bool
    {
        if ($this->isAdminOrSuperAdmin()) {
            return true;
        }

        if ($this->isTeacher()) {
            return in_array($degreeId, $this->assignedDegreeIds(), true);
        }

        if ($this->isStudent()) {
            return (int) $this->degree_id === $degreeId;
        }

        if ($this->isParent()) {
            return $this->children()->where('degree_id', $degreeId)->exists();
        }

        return false;
    }

    /**
     * Determine whether this teacher can grade/manage a given subject (fail-closed).
     */
    public function canTeachSubject(int $subjectId): bool
    {
        if ($this->isAdminOrSuperAdmin()) {
            return true;
        }

        if (!$this->isTeacher()) {
            return false;
        }

        if ($this->subject_id !== null && (int) $this->subject_id === $subjectId) {
            return true;
        }

        // Also allow if explicitly scheduled for that subject in timetables or monthly plans
        return DB::table('timetables')
            ->where('teacher_id', $this->id)
            ->where('subject_id', $subjectId)
            ->exists()
            || DB::table('monthly_subject_plans')
                ->where('teacher_id', $this->id)
                ->where('subject_id', $subjectId)
                ->exists();
    }

    /**
     * Determine whether this parent is linked to the given child user.
     */
    public function isParentOf(User $child): bool
    {
        return $child->isStudent()
            && (int) $child->student_parent_id === (int) $this->id;
    }
}
