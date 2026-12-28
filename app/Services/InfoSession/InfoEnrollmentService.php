<?php

namespace App\Services\InfoSession;

use App\Models\AllowedStudent;
use App\Models\InfoSessionEnrollment;
use App\Models\User;
use App\Support\NameNormalizer;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class InfoEnrollmentService
{
    public function __construct(
        private readonly RollingCodeService $rollingCodes,
        private readonly InfoGroupAssignmentService $groupAssignment,
    ) {
    }

    /**
     * Public submission flow:
     * 1. Validate & consume active 60-second code
     * 2. Strictly match against private whitelist (available only, zero duplicates, zero unlisted)
     * 3. Create pending User (`is_approved = false`, `approval_status = 'pending'`)
     * 4. Lock whitelist entry as `pending` and record `info_session_enrollments`
     */
    public function submitPublicEnrollment(array $data): InfoSessionEnrollment
    {
        return DB::transaction(function () use ($data) {
            $accessCode = $this->rollingCodes->validateAndConsumeInTransaction((string) $data['access_code']);
            if (!$accessCode) {
                throw ValidationException::withMessages([
                    'access_code' => ["Le code d'accès est invalide, expiré ou déjà révoqué. Demandez le nouveau code à l'administration."],
                ]);
            }

            $firstName = trim(strip_tags((string) $data['first_name']));
            $lastName  = trim(strip_tags((string) $data['last_name']));
            $candidates = NameNormalizer::candidates($firstName, $lastName);

            /** @var AllowedStudent|null $whitelistEntry */
            $whitelistEntry = AllowedStudent::query()
                ->whereIn('normalized_name', $candidates)
                ->lockForUpdate()
                ->first();

            // Fallback: tolerant matching across word order & compound-name spacing (e.g. "Abde rrahmane" == "Abderrahmane")
            if (!$whitelistEntry) {
                $matchedId = AllowedStudent::query()
                    ->get(['id', 'full_name'])
                    ->first(fn (AllowedStudent $row) => NameNormalizer::matches($firstName, $lastName, (string) $row->full_name))
                    ?->id;

                if ($matchedId) {
                    $whitelistEntry = AllowedStudent::query()
                        ->whereKey($matchedId)
                        ->lockForUpdate()
                        ->first();
                }
            }

            if (!$whitelistEntry) {
                throw ValidationException::withMessages([
                    'last_name' => ["Votre nom ne figure pas sur la liste autorisée pour les séances d'informatique."],
                ]);
            }

            if ($whitelistEntry->status !== AllowedStudent::STATUS_AVAILABLE) {
                throw ValidationException::withMessages([
                    'last_name' => ["Une demande ou un compte existe déjà pour cet étudiant. Les inscriptions en double sont interdites."],
                ]);
            }

            // If whitelist entry specifies a degree, enforce strict consistency
            if ($whitelistEntry->degree_id !== null && (int) $whitelistEntry->degree_id !== (int) $data['degree_id']) {
                throw ValidationException::withMessages([
                    'degree_id' => ["Le niveau sélectionné ne correspond pas à votre niveau enregistré dans la liste autorisée."],
                ]);
            }

            $email = mb_strtolower(trim((string) $data['email']));
            $phone = trim((string) $data['phone']);

            if (User::where('email', $email)->exists()) {
                throw ValidationException::withMessages([
                    'email' => ["Cet email @takwa.com est déjà utilisé par un autre compte."],
                ]);
            }

            if ($phone !== '' && User::where('phone', $phone)->exists()) {
                throw ValidationException::withMessages([
                    'phone' => ["Ce numéro de téléphone est déjà associé à un autre compte."],
                ]);
            }

            // Create pending (inactive) student account
            $student = new User();
            $student->forceFill([
                'firstname'       => $firstName,
                'lastname'        => $lastName,
                'email'           => $email,
                'phone'           => $phone,
                'password'        => Hash::make((string) $data['password']),
                'degree_id'       => (int) $data['degree_id'],
                'role'            => 'student',
                'is_approved'     => false,
                'approval_status' => 'pending',
            ])->save();

            $student->syncRoleEverywhere('student');

            $whitelistEntry->update([
                'status'             => AllowedStudent::STATUS_PENDING,
                'claimed_by_user_id' => $student->id,
                'consumed_at'        => now(),
            ]);

            $enrollment = InfoSessionEnrollment::create([
                'allowed_student_id' => $whitelistEntry->id,
                'user_id'            => $student->id,
                'access_code_id'     => $accessCode->id,
                'first_name'         => $firstName,
                'last_name'          => $lastName,
                'email'              => $email,
                'phone'              => $phone,
                'degree_id'          => (int) $data['degree_id'],
                'parent_name'        => trim(strip_tags((string) $data['parent_name'])),
                'parent_email'       => mb_strtolower(trim((string) $data['parent_email'])),
                'status'             => InfoSessionEnrollment::STATUS_PENDING,
            ]);

            return $enrollment->load(['degree:id,name,slug', 'allowedStudent:id,full_name,status']);
        });
    }

    /**
     * Admin approves a pending enrollment inside a DB transaction:
     * - Activates the student account (`is_approved = true`, `approval_status = 'approved'`)
     * - Finds or creates the linked parent account and attaches `student_parent_id`
     * - Assigns student to a group of max 12 strictly matching `degree_id`
     * - Marks whitelist entry as `approved`
     */
    public function approveEnrollment(InfoSessionEnrollment $enrollment, User $admin, ?string $adminNotes = null): array
    {
        return DB::transaction(function () use ($enrollment, $admin, $adminNotes) {
            /** @var InfoSessionEnrollment $locked */
            $locked = InfoSessionEnrollment::query()
                ->whereKey($enrollment->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($locked->status !== InfoSessionEnrollment::STATUS_PENDING) {
                throw ValidationException::withMessages([
                    'status' => ["Cette demande d'inscription a déjà été traitée ({$locked->status})."],
                ]);
            }

            /** @var AllowedStudent $whitelist */
            $whitelist = AllowedStudent::query()
                ->whereKey($locked->allowed_student_id)
                ->lockForUpdate()
                ->firstOrFail();

            /** @var User $student */
            $student = User::query()
                ->whereKey($locked->user_id)
                ->lockForUpdate()
                ->firstOrFail();

            // Find or create Parent user by parent_email (if distinct from student email)
            $parentCreated = false;
            $parentTempPassword = null;
            $parentUser = User::where('email', $locked->parent_email)->first();

            if (!$parentUser) {
                $parts = preg_split('/\s+/', trim($locked->parent_name), 2) ?: [];
                $pFirst = $parts[0] ?? 'Parent';
                $pLast  = $parts[1] ?? $locked->last_name;
                $parentTempPassword = Str::password(12, true, true, false, false);

                $parentUser = new User();
                $parentUser->forceFill([
                    'firstname'       => $pFirst,
                    'lastname'        => $pLast,
                    'email'           => $locked->parent_email,
                    'password'        => Hash::make($parentTempPassword),
                    'role'            => 'parent',
                    'is_approved'     => true,
                    'approval_status' => 'approved',
                    'approved_at'     => now(),
                    'approved_by'     => $admin->id,
                ])->save();

                $parentUser->syncRoleEverywhere('parent');
                $parentCreated = true;
            }

            // Activate student account, grant Informatique access & link parent
            $student->forceFill([
                'degree_id'               => $locked->degree_id,
                'student_parent_id'       => $parentUser->id,
                'is_approved'             => true,
                'approval_status'         => 'approved',
                'has_informatique_access' => true,
                'approved_at'             => now(),
                'approved_by'             => $admin->id,
            ])->save();

            $student->syncRoleEverywhere('student');

            // Assign to group of max 12 strictly within student's degree
            $group = $this->groupAssignment->assignStudentToDegreeGroup($student, (int) $locked->degree_id);

            $whitelist->update([
                'status'             => AllowedStudent::STATUS_APPROVED,
                'degree_id'          => $locked->degree_id,
                'claimed_by_user_id' => $student->id,
                'consumed_at'        => $whitelist->consumed_at ?? now(),
            ]);

            $locked->update([
                'status'            => InfoSessionEnrollment::STATUS_APPROVED,
                'assigned_group_id' => $group->id,
                'admin_notes'       => $adminNotes,
                'reviewed_by'       => $admin->id,
                'reviewed_at'       => now(),
            ]);

            return [
                'enrollment'           => $locked->fresh(['degree:id,name,slug', 'assignedGroup:id,name,degree_id,max_capacity', 'allowedStudent:id,full_name,status']),
                'group'                => $group,
                'parent_created'       => $parentCreated,
                'parent_temp_password' => $parentTempPassword,
            ];
        });
    }

    /**
     * Admin rejects a pending enrollment:
     * - Deletes the unapproved pending User record so the email can be re-used if typo/retry
     * - Releases the whitelist entry back to `available`
     * - Preserves the rejected enrollment record for full audit trail
     */
    public function rejectEnrollment(InfoSessionEnrollment $enrollment, User $admin, ?string $adminNotes = null): InfoSessionEnrollment
    {
        return DB::transaction(function () use ($enrollment, $admin, $adminNotes) {
            /** @var InfoSessionEnrollment $locked */
            $locked = InfoSessionEnrollment::query()
                ->whereKey($enrollment->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($locked->status !== InfoSessionEnrollment::STATUS_PENDING) {
                throw ValidationException::withMessages([
                    'status' => ["Cette demande d'inscription a déjà été traitée ({$locked->status})."],
                ]);
            }

            $userId = $locked->user_id;

            $locked->update([
                'status'      => InfoSessionEnrollment::STATUS_REJECTED,
                'user_id'     => null,
                'admin_notes' => $adminNotes,
                'reviewed_by' => $admin->id,
                'reviewed_at' => now(),
            ]);

            // Release whitelist entry back to available
            AllowedStudent::query()
                ->whereKey($locked->allowed_student_id)
                ->update([
                    'status'             => AllowedStudent::STATUS_AVAILABLE,
                    'claimed_by_user_id' => null,
                    'consumed_at'        => null,
                ]);

            // Clean up unapproved pending user account safely
            if ($userId) {
                $pendingUser = User::query()
                    ->whereKey($userId)
                    ->where('is_approved', false)
                    ->where('role', 'student')
                    ->first();

                if ($pendingUser) {
                    $pendingUser->groups()->detach();
                    $pendingUser->syncRoles([]);
                    $pendingUser->delete();
                }
            }

            return $locked->fresh(['degree:id,name,slug', 'allowedStudent:id,full_name,status']);
        });
    }

    /**
     * Admin manually creates an active, approved student account directly:
     * - Creates User (role=student, is_approved=true) with chosen or auto-generated password
     * - Optionally links/creates Parent user by parent_email
     * - Assigns student to chosen group (same degree, max 12) OR auto-assigns to degree group of max 12
     * - Syncs `allowed_students` as `approved` (matching existing whitelist entry or creating one to avoid future duplicates)
     * - Records an `approved` entry in `info_session_enrollments`
     */
    public function createManualStudent(array $data, User $admin): array
    {
        return DB::transaction(function () use ($data, $admin) {
            $firstName = trim(strip_tags((string) $data['first_name']));
            $lastName  = trim(strip_tags((string) $data['last_name']));
            $email     = mb_strtolower(trim((string) $data['email']));
            $phone     = !empty($data['phone']) ? trim((string) $data['phone']) : null;
            $degreeId  = (int) $data['degree_id'];
            $groupId   = !empty($data['group_id']) ? (int) $data['group_id'] : null;

            $plainPassword = !empty($data['password'])
                ? (string) $data['password']
                : Str::password(10, true, true, false, false);
            $passwordGenerated = empty($data['password']);

            // Find or create parent if parent_email provided
            $parentUser = null;
            $parentCreated = false;
            $parentTempPassword = null;
            $parentEmail = !empty($data['parent_email']) ? mb_strtolower(trim((string) $data['parent_email'])) : null;
            $parentName  = !empty($data['parent_name']) ? trim(strip_tags((string) $data['parent_name'])) : null;

            if ($parentEmail) {
                $parentUser = User::where('email', $parentEmail)->first();
                if (!$parentUser) {
                    $parts = preg_split('/\s+/', trim($parentName ?: "Parent {$lastName}"), 2) ?: [];
                    $pFirst = $parts[0] ?? 'Parent';
                    $pLast  = $parts[1] ?? $lastName;
                    $parentTempPassword = Str::password(10, true, true, false, false);

                    $parentUser = new User();
                    $parentUser->forceFill([
                        'firstname'       => $pFirst,
                        'lastname'        => $pLast,
                        'email'           => $parentEmail,
                        'password'        => Hash::make($parentTempPassword),
                        'role'            => 'parent',
                        'is_approved'     => true,
                        'approval_status' => 'approved',
                        'approved_at'     => now(),
                        'approved_by'     => $admin->id,
                    ])->save();
                    $parentUser->syncRoleEverywhere('parent');
                    $parentCreated = true;
                }
            }

            // Create active student account immediately with Informatique access enabled
            $student = new User();
            $student->forceFill([
                'firstname'               => $firstName,
                'lastname'                => $lastName,
                'email'                   => $email,
                'gender'                  => in_array(($data['gender'] ?? null), ['m', 'f'], true) ? $data['gender'] : 'm',
                'phone'                   => $phone,
                'password'                => Hash::make($plainPassword),
                'degree_id'               => $degreeId,
                'student_parent_id'       => $parentUser?->id,
                'role'                    => 'student',
                'is_approved'             => true,
                'approval_status'         => 'approved',
                'has_informatique_access' => true,
                'approved_at'             => now(),
                'approved_by'             => $admin->id,
            ])->save();
            $student->syncRoleEverywhere('student');

            // Assign to explicit group (same degree, max 12) OR auto-assign to degree group
            if ($groupId) {
                $targetGroup = \App\Models\Group::findOrFail($groupId);
                $group = $this->groupAssignment->moveStudentToGroup($student, $targetGroup);
            } else {
                $group = $this->groupAssignment->assignStudentToDegreeGroup($student, $degreeId);
            }

            // Sync private whitelist entry (mark existing entry approved OR create one so name cannot be reused)
            $whitelistEntry = AllowedStudent::query()
                ->get(['id', 'full_name'])
                ->first(fn (AllowedStudent $row) => NameNormalizer::matches($firstName, $lastName, (string) $row->full_name));

            if ($whitelistEntry) {
                $whitelist = AllowedStudent::query()->whereKey($whitelistEntry->id)->lockForUpdate()->first();
                $whitelist->update([
                    'status'             => AllowedStudent::STATUS_APPROVED,
                    'degree_id'          => $degreeId,
                    'claimed_by_user_id' => $student->id,
                    'consumed_at'        => $whitelist->consumed_at ?? now(),
                ]);
            } else {
                $fullName = NameNormalizer::combine($firstName, $lastName);
                $whitelist = AllowedStudent::create([
                    'first_name'         => $firstName,
                    'last_name'          => $lastName,
                    'full_name'          => $fullName,
                    'normalized_name'    => NameNormalizer::normalize($fullName),
                    'degree_id'          => $degreeId,
                    'status'             => AllowedStudent::STATUS_APPROVED,
                    'claimed_by_user_id' => $student->id,
                    'consumed_at'        => now(),
                    'created_by'         => $admin->id,
                ]);
            }

            $enrollment = InfoSessionEnrollment::create([
                'allowed_student_id' => $whitelist->id,
                'user_id'            => $student->id,
                'first_name'         => $firstName,
                'last_name'          => $lastName,
                'email'              => $email,
                'phone'              => $phone ?? '',
                'degree_id'          => $degreeId,
                'parent_name'        => $parentName ?? '',
                'parent_email'       => $parentEmail ?? '',
                'assigned_group_id'  => $group->id,
                'status'             => InfoSessionEnrollment::STATUS_APPROVED,
                'admin_notes'        => 'Créé manuellement par administrateur.',
                'reviewed_by'        => $admin->id,
                'reviewed_at'        => now(),
            ]);

            return [
                'student'              => $student->fresh(['degree:id,name,slug']),
                'group'                => $group,
                'enrollment'           => $enrollment,
                'password_generated'   => $passwordGenerated,
                'student_password'     => $plainPassword,
                'parent_created'       => $parentCreated,
                'parent_temp_password' => $parentTempPassword,
            ];
        });
    }
}
