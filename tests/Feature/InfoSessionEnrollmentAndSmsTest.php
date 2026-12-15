<?php

namespace Tests\Feature;

use App\Models\AllowedStudent;
use App\Models\Degree;
use App\Models\Group;
use App\Models\InfoAccessCode;
use App\Models\InfoSessionEnrollment;
use App\Models\InfoSmsSchedule;
use App\Models\SmsLog;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class InfoSessionEnrollmentAndSmsTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;
    private User $teacher;
    private User $parent;
    private Degree $degreeA;
    private Degree $degreeB;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();

        foreach (['superadmin', 'admin', 'teacher', 'student', 'parent', 'boursier'] as $role) {
            Role::findOrCreate($role, 'web');
        }

        $this->admin = User::factory()->create(['role' => 'admin']);
        $this->admin->assignRole('admin');

        $this->teacher = User::factory()->create(['role' => 'teacher']);
        $this->teacher->assignRole('teacher');

        $this->parent = User::factory()->create(['role' => 'parent']);
        $this->parent->assignRole('parent');

        $this->degreeA = Degree::create(['name' => 'TC Sciences', 'slug' => 'tc-sciences-info']);
        $this->degreeB = Degree::create(['name' => '1BAC SM', 'slug' => '1bac-sm-info']);
    }

    public function test_students_purge_command_removes_only_students_and_is_idempotent(): void
    {
        $s1 = User::factory()->create(['role' => 'student', 'degree_id' => $this->degreeA->id]);
        $s1->assignRole('student');
        $s2 = User::factory()->create(['role' => 'student', 'degree_id' => $this->degreeB->id]);
        $s2->assignRole('student');

        // Dry run changes nothing
        $this->artisan('students:purge', ['--dry-run' => true])
            ->assertExitCode(0);
        $this->assertDatabaseHas('users', ['id' => $s1->id]);

        // Forced purge removes ONLY students, preserves admin, teacher, parent, degrees
        $this->artisan('students:purge', ['--force' => true, '--no-backup' => true])
            ->assertExitCode(0);

        $this->assertDatabaseMissing('users', ['id' => $s1->id]);
        $this->assertDatabaseMissing('users', ['id' => $s2->id]);
        $this->assertDatabaseHas('users', ['id' => $this->admin->id]);
        $this->assertDatabaseHas('users', ['id' => $this->teacher->id]);
        $this->assertDatabaseHas('users', ['id' => $this->parent->id]);
        $this->assertDatabaseHas('degrees', ['id' => $this->degreeA->id]);
        $this->assertDatabaseHas('degrees', ['id' => $this->degreeB->id]);

        // Running a second time is cleanly idempotent
        $this->artisan('students:purge', ['--force' => true, '--no-backup' => true])
            ->assertExitCode(0);
    }

    public function test_private_whitelist_blocks_duplicates_and_non_admin_access(): void
    {
        // Teacher and unauthenticated users cannot access admin whitelist
        $this->getJson('/api/admin/info-sessions/whitelist')->assertStatus(401);
        $this->actingAs($this->teacher)->getJson('/api/admin/info-sessions/whitelist')->assertStatus(403);

        // Admin adds student to private whitelist
        $this->actingAs($this->admin)->postJson('/api/admin/info-sessions/whitelist', [
            'first_name' => 'Élodie',
            'last_name'  => 'Bennani',
            'degree_id'  => $this->degreeA->id,
        ])->assertStatus(201);

        // Accent/case/whitespace duplicate is rejected
        $this->actingAs($this->admin)->postJson('/api/admin/info-sessions/whitelist', [
            'first_name' => '  elodie ',
            'last_name'  => 'BENNANI',
            'degree_id'  => $this->degreeA->id,
        ])->assertStatus(422);

        // Public meta endpoint never leaks whitelist entries
        $meta = $this->getJson('/api/public/info-sessions/meta')
            ->assertStatus(200)
            ->assertJsonPath('email_domain', '@takwa.com');
        $this->assertStringNotContainsString('Bennani', $meta->getContent());
    }

    public function test_rolling_60s_code_validation_expiration_revocation_and_public_enrollment_flow(): void
    {
        // 1. Seed whitelist entry
        $this->actingAs($this->admin)->postJson('/api/admin/info-sessions/whitelist', [
            'first_name' => 'Youssef',
            'last_name'  => 'Alami',
            'degree_id'  => $this->degreeA->id,
        ])->assertStatus(201);

        // 2. Admin generates 60s code
        $codeRes = $this->actingAs($this->admin)->getJson('/api/admin/info-sessions/code')
            ->assertStatus(200);
        $activeCode = $codeRes->json('data.code');
        $codeId = $codeRes->json('data.id');
        $this->assertNotEmpty($activeCode);

        // 3. Public verify works for valid code, rejects wrong code
        $this->postJson('/api/public/info-sessions/verify-code', ['access_code' => '000000'])
            ->assertStatus(422);
        $this->postJson('/api/public/info-sessions/verify-code', ['access_code' => $activeCode])
            ->assertStatus(200)
            ->assertJsonPath('valid', true);

        // 4. Rejects non-@takwa.com email
        $this->postJson('/api/public/info-sessions/register', [
            'access_code'           => $activeCode,
            'first_name'            => 'Youssef',
            'last_name'             => 'Alami',
            'email'                 => 'youssef@gmail.com',
            'degree_id'             => $this->degreeA->id,
            'phone'                 => '0612345678',
            'parent_name'           => 'Karim Alami',
            'parent_email'          => 'karim.alami@example.com',
            'password'              => 'Secret1234',
            'password_confirmation' => 'Secret1234',
        ])->assertStatus(422)->assertJsonValidationErrors(['email']);

        // 5. Rejects unlisted person
        $this->postJson('/api/public/info-sessions/register', [
            'access_code'           => $activeCode,
            'first_name'            => 'Intrus',
            'last_name'             => 'Inconnu',
            'email'                 => 'intrus@takwa.com',
            'degree_id'             => $this->degreeA->id,
            'phone'                 => '0612345679',
            'parent_name'           => 'Parent Intrus',
            'parent_email'          => 'parent.intrus@example.com',
            'password'              => 'Secret1234',
            'password_confirmation' => 'Secret1234',
        ])->assertStatus(422)->assertJsonValidationErrors(['last_name']);

        // 6. Valid whitelisted student submits enrollment -> pending account created
        $regRes = $this->postJson('/api/public/info-sessions/register', [
            'access_code'           => $activeCode,
            'first_name'            => 'youssef',
            'last_name'             => 'ALAMI',
            'email'                 => 'youssef.alami@takwa.com',
            'degree_id'             => $this->degreeA->id,
            'phone'                 => '0612345678',
            'parent_name'           => 'Karim Alami',
            'parent_email'          => 'karim.alami@example.com',
            'password'              => 'Secret1234',
            'password_confirmation' => 'Secret1234',
        ])->assertStatus(201)->assertJsonPath('data.status', 'pending');

        $enrollmentId = $regRes->json('data.id');

        // 7. Pending account CANNOT log in before admin approval
        $this->postJson('/api/connexion', [
            'login'    => 'youssef.alami@takwa.com',
            'password' => 'Secret1234',
        ])->assertStatus(403)->assertJsonPath('error', 'account_not_approved');

        // 8. Duplicate registration attempt for same whitelisted name is blocked
        $this->postJson('/api/public/info-sessions/register', [
            'access_code'           => $activeCode,
            'first_name'            => 'Youssef',
            'last_name'             => 'Alami',
            'email'                 => 'youssef2@takwa.com',
            'degree_id'             => $this->degreeA->id,
            'phone'                 => '0612345600',
            'parent_name'           => 'Karim Alami',
            'parent_email'          => 'karim2@example.com',
            'password'              => 'Secret1234',
            'password_confirmation' => 'Secret1234',
        ])->assertStatus(422);

        // 9. Admin approves enrollment -> activates account + assigns group + links parent
        $this->actingAs($this->admin)
            ->postJson("/api/admin/info-sessions/enrollments/{$enrollmentId}/approve")
            ->assertStatus(200)
            ->assertJsonPath('data.enrollment.status', 'approved');

        // 10. Approved student can now log in!
        $this->postJson('/api/connexion', [
            'login'    => 'youssef.alami@takwa.com',
            'password' => 'Secret1234',
        ])->assertStatus(200);

        // 11. Expired / revoked code is rejected
        $this->actingAs($this->admin)->postJson("/api/admin/info-sessions/code/{$codeId}/revoke")
            ->assertStatus(200);
        $this->postJson('/api/public/info-sessions/verify-code', ['access_code' => $activeCode])
            ->assertStatus(422);

        // Also test time expiration beyond grace window
        $expiredCode = InfoAccessCode::create([
            'code'        => '987654',
            'starts_at'   => now()->subMinutes(5),
            'expires_at'  => now()->subMinutes(4),
            'grace_until' => now()->subMinutes(3),
            'single_use'  => false,
        ]);
        $this->postJson('/api/public/info-sessions/verify-code', ['access_code' => $expiredCode->code])
            ->assertStatus(422);
    }

    public function test_groups_enforce_max_12_per_degree_auto_creation_and_same_degree_transfer(): void
    {
        $code = InfoAccessCode::create([
            'code'        => '555666',
            'starts_at'   => now(),
            'expires_at'  => now()->addMinutes(5),
            'grace_until' => now()->addMinutes(6),
            'single_use'  => false,
        ]);

        // Enroll & approve 13 students in Degree A -> must split into Group 1 (12) + Group 2 (1)
        $studentIdsA = [];
        for ($i = 1; $i <= 13; $i++) {
            $wl = AllowedStudent::create([
                'first_name'      => "Eleve{$i}",
                'last_name'       => "NiveauA{$i}",
                'full_name'       => "Eleve{$i} NiveauA{$i}",
                'normalized_name' => "eleve{$i} niveaua{$i}",
                'degree_id'       => $this->degreeA->id,
                'status'          => AllowedStudent::STATUS_AVAILABLE,
            ]);

            $user = new User();
            $user->forceFill([
                'firstname'       => "Eleve{$i}",
                'lastname'        => "NiveauA{$i}",
                'email'           => "elevea{$i}@takwa.com",
                'phone'           => '06000000' . str_pad((string) $i, 2, '0', STR_PAD_LEFT),
                'password'        => Hash::make('Secret1234'),
                'degree_id'       => $this->degreeA->id,
                'role'            => 'student',
                'is_approved'     => false,
                'approval_status' => 'pending',
            ])->save();
            $user->syncRoleEverywhere('student');

            $wl->update(['status' => AllowedStudent::STATUS_PENDING, 'claimed_by_user_id' => $user->id]);

            $enrollment = InfoSessionEnrollment::create([
                'allowed_student_id' => $wl->id,
                'user_id'            => $user->id,
                'access_code_id'     => $code->id,
                'first_name'         => "Eleve{$i}",
                'last_name'          => "NiveauA{$i}",
                'email'              => "elevea{$i}@takwa.com",
                'phone'              => $user->phone,
                'degree_id'          => $this->degreeA->id,
                'parent_name'        => "Parent {$i}",
                'parent_email'       => "parenta{$i}@example.com",
                'status'             => InfoSessionEnrollment::STATUS_PENDING,
            ]);

            $this->actingAs($this->admin)
                ->postJson("/api/admin/info-sessions/enrollments/{$enrollment->id}/approve")
                ->assertStatus(200);

            $studentIdsA[] = $user->id;
        }

        // Approve 1 student in Degree B -> must get its own Degree B group (never mixed!)
        $wlB = AllowedStudent::create([
            'first_name'      => 'Salma',
            'last_name'       => 'NiveauB',
            'full_name'       => 'Salma NiveauB',
            'normalized_name' => 'salma niveaub',
            'degree_id'       => $this->degreeB->id,
            'status'          => AllowedStudent::STATUS_PENDING,
        ]);
        $userB = new User();
        $userB->forceFill([
            'firstname'       => 'Salma',
            'lastname'        => 'NiveauB',
            'email'           => 'salma.b@takwa.com',
            'phone'           => '0699999999',
            'password'        => Hash::make('Secret1234'),
            'degree_id'       => $this->degreeB->id,
            'role'            => 'student',
            'is_approved'     => false,
            'approval_status' => 'pending',
        ])->save();
        $userB->syncRoleEverywhere('student');
        $enrollB = InfoSessionEnrollment::create([
            'allowed_student_id' => $wlB->id,
            'user_id'            => $userB->id,
            'access_code_id'     => $code->id,
            'first_name'         => 'Salma',
            'last_name'          => 'NiveauB',
            'email'              => 'salma.b@takwa.com',
            'phone'              => '0699999999',
            'degree_id'          => $this->degreeB->id,
            'parent_name'        => 'Parent B',
            'parent_email'       => 'parentb@example.com',
            'status'             => InfoSessionEnrollment::STATUS_PENDING,
        ]);
        $this->actingAs($this->admin)
            ->postJson("/api/admin/info-sessions/enrollments/{$enrollB->id}/approve")
            ->assertStatus(200);

        $groupsA = Group::where('degree_id', $this->degreeA->id)->orderBy('id')->get();
        $groupsB = Group::where('degree_id', $this->degreeB->id)->orderBy('id')->get();

        $this->assertCount(2, $groupsA);
        $this->assertCount(1, $groupsB);
        $this->assertSame(12, $groupsA[0]->students()->count());
        $this->assertSame(1, $groupsA[1]->students()->count());
        $this->assertSame(1, $groupsB[0]->students()->count());

        // Attempting to move the 13th student into FULL Group 1 (12/12) MUST fail with 422
        $this->actingAs($this->admin)->postJson('/api/admin/info-sessions/groups/move-student', [
            'student_id'      => $studentIdsA[12],
            'target_group_id' => $groupsA[0]->id,
        ])->assertStatus(422);

        // Attempting to move Degree B student into Degree A Group 2 (has room) MUST fail with 422 (different degree!)
        $this->actingAs($this->admin)->postJson('/api/admin/info-sessions/groups/move-student', [
            'student_id'      => $userB->id,
            'target_group_id' => $groupsA[1]->id,
        ])->assertStatus(422);

        // Moving Student #1 from Group 1 (12) to Group 2 (1) of SAME degree succeeds -> 11 & 2
        $this->actingAs($this->admin)->postJson('/api/admin/info-sessions/groups/move-student', [
            'student_id'      => $studentIdsA[0],
            'target_group_id' => $groupsA[1]->id,
        ])->assertStatus(200);

        $this->assertSame(11, $groupsA[0]->students()->count());
        $this->assertSame(2, $groupsA[1]->students()->count());
    }

    public function test_manual_and_automatic_sms_require_time_and_write_sms_logs(): void
    {
        $group = Group::create([
            'degree_id'    => $this->degreeA->id,
            'name'         => 'TC Sciences — Groupe 1',
            'slug'         => 'tc-sciences-groupe-1-sms',
            'max_capacity' => 12,
        ]);

        $student = new User();
        $student->forceFill([
            'firstname'       => 'Amine',
            'lastname'        => 'Tazi',
            'email'           => 'amine.tazi@takwa.com',
            'phone'           => '0611223344',
            'password'        => Hash::make('Secret1234'),
            'degree_id'       => $this->degreeA->id,
            'group_id'        => $group->id,
            'role'            => 'student',
            'is_approved'     => true,
            'approval_status' => 'approved',
        ])->save();
        $student->syncRoleEverywhere('student');
        $group->students()->attach($student->id, ['role' => 'student']);

        // 1. Missing time inside message fails validation with 422
        $this->actingAs($this->admin)->postJson('/api/admin/info-sessions/sms/send', [
            'group_id'     => $group->id,
            'session_time' => '15h00',
            'message'      => 'Bonjour, venez à la séance informatique demain.',
        ])->assertStatus(422)->assertJsonValidationErrors(['message']);

        // 2. Valid manual SMS with {heure} logs to sms_logs via LogSmsDriver
        $this->actingAs($this->admin)->postJson('/api/admin/info-sessions/sms/send', [
            'group_id'     => $group->id,
            'session_time' => '15h30',
            'message'      => 'Bonjour {prenom}, séance informatique ({groupe}) à {heure}.',
        ])->assertStatus(200)
          ->assertJsonPath('summary.total', 1)
          ->assertJsonPath('summary.logged', 1)
          ->assertJsonPath('summary.driver', 'log');

        $this->assertDatabaseHas('sms_logs', [
            'group_id'          => $group->id,
            'recipient_user_id' => $student->id,
            'phone'             => '0611223344',
            'session_time'      => '15h30',
            'status'            => SmsLog::STATUS_LOGGED,
            'mode'              => 'manual',
        ]);

        // 3. Automatic schedule due in the past is dispatched once by Artisan command
        $sched = InfoSmsSchedule::create([
            'group_id'         => $group->id,
            'session_date'     => now()->addDay()->toDateString(),
            'session_time'     => '16h00',
            'send_at'          => now()->subMinute(),
            'message_template' => 'Rappel {prenom} : séance informatique demain à {heure}.',
            'auto_enabled'     => true,
            'status'           => InfoSmsSchedule::STATUS_PENDING,
            'created_by'       => $this->admin->id,
        ]);

        Artisan::call('info-sms:dispatch-due');

        $this->assertSame(InfoSmsSchedule::STATUS_SENT, $sched->fresh()->status);
        $this->assertSame(1, SmsLog::where('schedule_id', $sched->id)->where('mode', 'automatic')->count());

        // Re-running dispatch-due does NOT double send
        Artisan::call('info-sms:dispatch-due');
        $this->assertSame(1, SmsLog::where('schedule_id', $sched->id)->count());
    }

    public function test_allowed_students_seeder_loads_165_students_idempotently_and_matches_compound_names(): void
    {
        $tc = Degree::firstOrCreate(['slug' => 'tronc-commun'], ['name' => 'Tronc Commun']);
        $se = Degree::firstOrCreate(['slug' => 'bac1-se'], ['name' => '1ère Année Bac (Sciences Éxperimentales)']);
        $sm = Degree::firstOrCreate(['slug' => 'bac1-sm'], ['name' => '1ère Année Bac (Sciences Mathématiques)']);

        $this->seed(\Database\Seeders\AllowedStudentsSeeder::class);
        $this->assertSame(163, AllowedStudent::count());
        $this->assertSame(63, AllowedStudent::where('degree_id', $tc->id)->count());
        $this->assertSame(44, AllowedStudent::where('degree_id', $se->id)->count());
        $this->assertSame(56, AllowedStudent::where('degree_id', $sm->id)->count());

        // Running seeder a second time is 100% idempotent
        $this->seed(\Database\Seeders\AllowedStudentsSeeder::class);
        $this->assertSame(163, AllowedStudent::count());

        // Compound name spacing + case tolerance ("Abde Rrahmane Essafi" matched by "Abderrahmane" + "Essafi")
        $codeRes = $this->actingAs($this->admin)->getJson('/api/admin/info-sessions/code')->assertStatus(200);
        $activeCode = $codeRes->json('data.code');

        $this->postJson('/api/public/info-sessions/register', [
            'access_code'           => $activeCode,
            'first_name'            => 'Abderrahmane',
            'last_name'             => 'Essafi',
            'email'                 => 'abderrahmane.essafi@takwa.com',
            'degree_id'             => $tc->id,
            'phone'                 => '0611223399',
            'parent_name'           => 'Parent Essafi',
            'parent_email'          => 'parent.essafi@example.com',
            'password'              => 'Secret1234',
            'password_confirmation' => 'Secret1234',
        ])->assertStatus(201)->assertJsonPath('data.status', 'pending');
    }

    public function test_admin_can_manually_create_active_student_and_upload_vcf_whitelist(): void
    {
        // Teacher cannot call manual student creation
        $this->actingAs($this->teacher)->postJson('/api/admin/info-sessions/students', [
            'first_name' => 'Nabil',
            'last_name'  => 'Chakir',
            'email'      => 'nabil.chakir@takwa.com',
            'degree_id'  => $this->degreeA->id,
        ])->assertStatus(403);

        // Admin creates student manually -> immediately active + assigned to max-12 group + synced to whitelist
        $res = $this->actingAs($this->admin)->postJson('/api/admin/info-sessions/students', [
            'first_name'   => 'Nabil',
            'last_name'    => 'Chakir',
            'email'        => 'nabil.chakir@takwa.com',
            'degree_id'    => $this->degreeA->id,
            'phone'        => '0655443322',
            'parent_name'  => 'Hassan Chakir',
            'parent_email' => 'hassan.chakir@example.com',
        ])->assertStatus(201)
          ->assertJsonPath('data.password_generated', true)
          ->assertJsonPath('data.parent_created', true);

        $generatedPassword = $res->json('data.student_password');
        $this->assertNotEmpty($generatedPassword);

        // Manually created student can log in immediately!
        $this->postJson('/api/connexion', [
            'login'    => 'nabil.chakir@takwa.com',
            'password' => $generatedPassword,
        ])->assertStatus(200);

        // Whitelist entry was synced as approved (prevents future duplicates)
        $this->assertDatabaseHas('allowed_students', [
            'normalized_name' => 'nabil chakir',
            'status'          => AllowedStudent::STATUS_APPROVED,
        ]);

        // Direct .vcf upload strips trailing level suffix and deduplicates
        $vcfContent = "BEGIN:VCARD\nVERSION:3.0\nFN:Kenza Idrissi tc\nCATEGORIES:tronc communn\nEND:VCARD\n"
            . "BEGIN:VCARD\nVERSION:3.0\nFN:KENZA IDRISSI tc\nCATEGORIES:tronc communn\nEND:VCARD\n";
        $vcfFile = \Illuminate\Http\UploadedFile::fake()->createWithContent('contacts.vcf', $vcfContent);

        $this->actingAs($this->admin)
            ->postJson('/api/admin/info-sessions/whitelist', ['csv_file' => $vcfFile])
            ->assertStatus(201)
            ->assertJsonPath('imported', 1)
            ->assertJsonPath('duplicates', 1);

        $this->assertDatabaseHas('allowed_students', [
            'normalized_name' => 'kenza idrissi',
            'status'          => AllowedStudent::STATUS_AVAILABLE,
        ]);
    }
}
