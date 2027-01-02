<?php

namespace Tests\Feature;

use App\Models\AttendanceSession;
use App\Models\Degree;
use App\Models\RegistrationApplication;
use App\Models\RegistrationPeriod;
use App\Models\Subject;
use App\Models\Test;
use App\Models\TestAssignment;
use App\Models\TestAttempt;
use App\Models\TestQuestion;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class AppSecHardeningTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        foreach (['superadmin', 'admin', 'teacher', 'student', 'parent', 'boursier'] as $r) {
            Role::firstOrCreate(['name' => $r, 'guard_name' => 'web']);
        }
    }

    public function test_revoked_admin_loses_admin_privileges_everywhere_and_guards_apply(): void
    {
        $superAdmin = User::factory()->create(['email' => 'super@takwa.com']);
        $superAdmin->syncRoleEverywhere('superadmin');
        $superAdmin->assignRole('admin');

        $admin = User::factory()->create(['email' => 'admin1@takwa.com']);
        $admin->syncRoleEverywhere('admin');

        $dualUser = User::factory()->create(['email' => 'dual@takwa.com']);
        $dualUser->syncRoleEverywhere('admin');
        $dualUser->assignRole('teacher');

        // Self-revocation is blocked
        $this->actingAs($admin)
            ->postJson("/api/admin/admins/{$admin->id}/revoke")
            ->assertStatus(422);

        // Regular admin cannot revoke a superadmin
        $this->actingAs($admin)
            ->postJson("/api/admin/admins/{$superAdmin->id}/revoke")
            ->assertStatus(403);

        // Revoking dualUser strips Spatie 'admin' AND resyncs legacy `users.role`
        $this->actingAs($admin)
            ->postJson("/api/admin/admins/{$dualUser->id}/revoke")
            ->assertOk();

        $freshDual = $dualUser->fresh('roles');
        $this->assertFalse($freshDual->hasRole('admin'));
        $this->assertSame('teacher', $freshDual->role);
        $this->assertFalse($freshDual->isAdminOrSuperAdmin());
        $this->assertTrue($freshDual->isTeacher());
    }

    public function test_student_cannot_revalidate_invalidated_exam_attempt(): void
    {
        $degree = Degree::create(['name' => '2BAC PC', 'slug' => '2bac-pc']);
        $subject = Subject::create(['name' => 'Maths', 'code' => 'MATH']);

        $teacher = User::factory()->create(['subject_id' => $subject->id]);
        $teacher->syncRoleEverywhere('teacher');

        $student = User::factory()->create(['degree_id' => $degree->id]);
        $student->syncRoleEverywhere('student');

        $test = Test::create([
            'title'               => 'Contrôle 1',
            'teacher_id'          => $teacher->id,
            'global_time_minutes' => 30,
            'total_questions'     => 1,
            'grade_value'         => 20,
            'is_active'           => true,
        ]);

        $question = TestQuestion::create([
            'test_id'        => $test->id,
            'statement'      => '2 + 2 = ?',
            'options'        => ['3', '4'],
            'correct_answer' => '4',
            'order'          => 1,
        ]);

        TestAssignment::create([
            'test_id'    => $test->id,
            'student_id' => $student->id,
            'is_locked'  => false,
        ]);

        $attempt = TestAttempt::create([
            'test_id'    => $test->id,
            'student_id' => $student->id,
            'started_at' => now(),
            'is_valid'   => false, // Invalidated by teacher/admin
        ]);

        $this->actingAs($student)
            ->getJson("/api/eleve/attempts/{$attempt->id}")
            ->assertStatus(403);

        $this->actingAs($student)
            ->postJson("/api/eleve/attempts/{$attempt->id}/answer", [
                'question_id' => $question->id,
                'answer'      => '4',
            ])
            ->assertStatus(403);

        $this->actingAs($student)
            ->postJson("/api/eleve/attempts/{$attempt->id}/submit")
            ->assertStatus(403);

        $attempt->refresh();
        $this->assertFalse((bool) $attempt->is_valid);
        $this->assertNull($attempt->completed_at);
    }

    public function test_teacher_with_null_subject_fails_closed_and_unassigned_student_is_blocked(): void
    {
        $subject = Subject::create(['name' => 'Physique', 'code' => 'PHY']);

        $teacherNoSubject = User::factory()->create(['subject_id' => null]);
        $teacherNoSubject->syncRoleEverywhere('teacher');

        $this->assertFalse($teacherNoSubject->canTeachSubject($subject->id));

        $teacherWithSubject = User::factory()->create(['subject_id' => $subject->id]);
        $teacherWithSubject->syncRoleEverywhere('teacher');

        $studentNoDegree = User::factory()->create(['degree_id' => null]);
        $studentNoDegree->syncRoleEverywhere('student');

        $this->actingAs($teacherWithSubject)
            ->postJson('/api/enseignant/grades', [
                'student_id' => $studentNoDegree->id,
                'subject_id' => $subject->id,
                'term'       => 'S1',
                'exam_type'  => 'DS1',
                'score'      => 15,
                'max_score'  => 20,
            ])
            ->assertStatus(403);
    }

    public function test_public_registration_hides_reference_number_and_admin_notes_and_enforces_scheduled_capacity(): void
    {
        $degree = Degree::create(['name' => 'Tronc Commun', 'slug' => 'tc-sec']);

        $period = RegistrationPeriod::create([
            'title'                     => 'Session 2027',
            'academic_year'             => '2026-2027',
            'starts_at'                 => now()->subDay(),
            'ends_at'                   => now()->addWeek(),
            'is_active'                 => true,
            'require_pre_authorization' => false,
            'max_capacity_per_class'    => 1,
            'allowed_levels'            => [$degree->id],
        ]);

        $app = RegistrationApplication::create([
            'period_id'          => $period->id,
            'reference_number'   => 'INS-2027-9999',
            'student_code'       => 'CODE-1234',
            'first_name'         => 'Salma',
            'last_name'          => 'Bennani',
            'date_of_birth'      => '2010-05-01',
            'gender'             => 'f',
            'email'              => 'salma.bennani@example.com',
            'requested_class_id' => $degree->id,
            'parent_first_name'  => 'Karim',
            'parent_last_name'   => 'Bennani',
            'parent_email'       => 'karim.bennani@example.com',
            'parent_phone'       => '0611223344',
            'status'             => RegistrationApplication::STATUS_TEST_SCHEDULED,
            'admin_notes'        => 'Note interne confidentielle',
        ]);

        // 1. verify-eligibility MUST NOT leak reference_number
        $verifyRes = $this->postJson('/api/public/registration/verify-eligibility', [
            'student_code' => 'CODE-1234',
        ])->assertStatus(422);

        $this->assertStringNotContainsString('INS-2027-9999', (string) $verifyRes->json('message'));

        // 2. track MUST NOT expose internal admin_notes
        $trackRes = $this->postJson('/api/public/registration/track', [
            'reference_number' => $app->reference_number,
            'student_code'     => 'CODE-1234',
        ])->assertOk();

        $this->assertArrayNotHasKey('admin_notes', $trackRes->json('data'));

        // 3. apply MUST count STATUS_TEST_SCHEDULED toward max_capacity_per_class (1/1 -> blocked!)
        $this->postJson('/api/public/registration/apply', [
            'student_code'       => 'CODE-5678',
            'first_name'         => 'Adam',
            'last_name'          => 'Tazi',
            'date_of_birth'      => '2010-06-01',
            'gender'             => 'm',
            'email'              => 'adam.tazi@example.com',
            'requested_class_id' => $degree->id,
            'parent_first_name'  => 'Omar',
            'parent_last_name'   => 'Tazi',
            'parent_email'       => 'omar.tazi@example.com',
            'parent_phone'       => '0655443322',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['requested_class_id']);
    }

    public function test_qr_attendance_rejects_forged_signature_and_cross_class_confirm_scan(): void
    {
        Storage::fake('local');
        Storage::fake('public');

        $admin = User::factory()->create();
        $admin->syncRoleEverywhere('admin');

        $degA = Degree::create(['name' => 'Classe A', 'slug' => 'classe-a']);
        $degB = Degree::create(['name' => 'Classe B', 'slug' => 'classe-b']);

        $studentB = User::factory()->create(['degree_id' => $degB->id]);
        $studentB->syncRoleEverywhere('student');

        $teacher = User::factory()->create();
        $teacher->syncRoleEverywhere('teacher');

        // Forged v2 QR signature must be rejected and NEVER written to public disk
        $forgedQr = json_encode([
            'classe_id'   => $degA->id,
            'group_id'    => null,
            'semaine_num' => 1,
            'annee'       => 2027,
            'version'     => 2,
            'sig'         => 'deadbeefdeadbeef',
        ]);

        $this->actingAs($admin)
            ->post('/api/admin/attendance/upload-scan', [
                'scan_file' => UploadedFile::fake()->image('sheet.png', 200, 200),
                'qr_data'   => $forgedQr,
            ])
            ->assertStatus(422);

        $this->assertEmpty(Storage::disk('public')->allFiles());

        // confirmScan must reject a student from another class and reject a non-student user
        $sessionA = AttendanceSession::create([
            'degree_id'    => $degA->id,
            'teacher_id'   => $teacher->id,
            'session_date' => now()->toDateString(),
            'start_time'   => '08:30:00',
            'end_time'     => '10:30:00',
        ]);

        $this->actingAs($admin)
            ->postJson('/api/admin/attendance/confirm-scan', [
                'records' => [
                    [
                        'student_id' => $studentB->id,
                        'session_id' => $sessionA->id,
                        'status'     => 'present',
                    ],
                ],
            ])
            ->assertStatus(422);
    }

    public function test_elab_formula_scan_enforces_student_daily_quota(): void
    {
        config(['services.smart_scan.driver' => 'mock']);
        Cache::flush();

        $student = User::factory()->create();
        $student->syncRoleEverywhere('student');

        for ($i = 1; $i <= 5; $i++) {
            $this->actingAs($student)
                ->postJson('/api/elab/formula-scan', [
                    'context'    => 'analysis_function',
                    'mode'       => 'keyboard',
                    'text_input' => "x^2 + {$i}",
                ])
                ->assertOk();
        }

        // 6th request on the same day must be blocked with 429
        $this->actingAs($student)
            ->postJson('/api/elab/formula-scan', [
                'context'    => 'analysis_function',
                'mode'       => 'keyboard',
                'text_input' => 'x^2 + 6',
            ])
            ->assertStatus(429);
    }
}
