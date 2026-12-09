<?php

namespace Tests\Feature;

use App\Models\Degree;
use App\Models\EligibleStudentWhitelist;
use App\Models\RegistrationApplication;
use App\Models\RegistrationPeriod;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class RegistrationSystemTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;
    private User $student;
    private Degree $classA;
    private Degree $classB;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();

        foreach (['superadmin', 'admin', 'teacher', 'student', 'parent', 'boursier'] as $r) {
            Role::findOrCreate($r);
        }

        $this->admin = User::factory()->create(['role' => 'admin']);
        $this->admin->assignRole('admin');

        $this->classA = Degree::create(['name' => 'TC Sciences', 'slug' => 'tc-sciences-reg']);
        $this->classB = Degree::create(['name' => '1BAC SM', 'slug' => '1bac-sm-reg']);

        $this->student = User::factory()->create(['role' => 'student', 'degree_id' => $this->classA->id]);
        $this->student->assignRole('student');
    }

    public function test_closed_period_blocks_public_registration_with_403_and_shows_next_opening(): void
    {
        // Upcoming period (starts in 3 days) -> currently closed
        RegistrationPeriod::create([
            'academic_year' => '2026-2027',
            'title'         => 'Inscriptions 2026-2027',
            'starts_at'     => now()->addDays(3),
            'ends_at'       => now()->addDays(30),
            'is_active'     => true,
        ]);

        $this->getJson('/api/public/registration/status')
            ->assertStatus(200)
            ->assertJsonPath('open', false)
            ->assertJsonPath('next_period.academic_year', '2026-2027');

        $this->postJson('/api/public/registration/verify-eligibility', [
            'student_code' => 'G123456',
            'last_name'    => 'Bennani',
        ])->assertStatus(403);

        $this->postJson('/api/public/registration/apply', [
            'student_code'       => 'G123456',
            'first_name'         => 'Youssef',
            'last_name'          => 'Bennani',
            'date_of_birth'      => '2010-05-12',
            'gender'             => 'm',
            'email'              => 'youssef.reg@example.com',
            'requested_class_id' => $this->classA->id,
            'parent_first_name'  => 'Karim',
            'parent_last_name'   => 'Bennani',
            'parent_email'       => 'karim.parent@example.com',
            'parent_phone'       => '0611223344',
        ])->assertStatus(403)
          ->assertJsonPath('next_period.academic_year', '2026-2027');
    }

    public function test_full_whitelist_private_upload_tracking_and_sibling_account_approval_flow(): void
    {
        Storage::fake('local');

        // 1. Non-admin cannot access admin registration endpoints
        $this->actingAs($this->student)->getJson('/api/admin/registrations/periods')->assertStatus(403);

        // 2. Admin creates an open pre-authorized period for classA only
        $periodRes = $this->actingAs($this->admin)->postJson('/api/admin/registrations/periods', [
            'academic_year'             => '2026-2027',
            'title'                     => 'Session Principale 2026-2027',
            'starts_at'                 => now()->subDay()->toIso8601String(),
            'ends_at'                   => now()->addDays(15)->toIso8601String(),
            'is_active'                 => true,
            'allowed_levels'            => [$this->classA->id],
            'require_pre_authorization' => true,
            'max_capacity_per_class'    => 30,
        ])->assertStatus(201);

        $periodId = $periodRes->json('data.id');

        // 3. Admin imports CSV whitelist with two siblings sharing a parent
        $csvContent = "student_code,last_name,first_name,target_class_id\nG100001,Alami,Salma,{$this->classA->id}\nG100002,Alami,Omar,{$this->classA->id}\n";
        $csvFile = UploadedFile::fake()->createWithContent('whitelist.csv', $csvContent);

        $this->actingAs($this->admin)
            ->postJson("/api/admin/registrations/periods/{$periodId}/whitelist", ['csv_file' => $csvFile])
            ->assertStatus(201)
            ->assertJsonPath('imported', 2);

        // 4. Unlisted student code is rejected with 403
        $this->postJson('/api/public/registration/verify-eligibility', [
            'student_code' => 'G999999',
            'last_name'    => 'Intrus',
        ])->assertStatus(403);

        // 5. Listed student verifies eligibility and gets prefill
        $this->postJson('/api/public/registration/verify-eligibility', [
            'student_code' => 'G100001',
            'last_name'    => 'Alami',
        ])->assertStatus(200)
          ->assertJsonPath('eligible', true)
          ->assertJsonPath('prefill.first_name', 'Salma');

        // 6. Malicious HTML upload is blocked (422)
        $badFile = UploadedFile::fake()->createWithContent('evil.html', '<script>alert(1)</script>');
        $this->postJson('/api/public/registration/apply', [
            'student_code'       => 'G100001',
            'first_name'         => 'Salma',
            'last_name'          => 'Alami',
            'date_of_birth'      => '2010-03-10',
            'gender'             => 'f',
            'email'              => 'salma.alami@example.com',
            'requested_class_id' => $this->classA->id,
            'parent_first_name'  => 'Rachid',
            'parent_last_name'   => 'Alami',
            'parent_email'       => 'rachid.alami@example.com',
            'parent_phone'       => '0622334455',
            'documents'          => [$badFile],
        ])->assertStatus(422)
          ->assertJsonValidationErrors(['documents.0']);

        // 7. Valid PDF upload succeeds, stored in private storage
        $pdf = UploadedFile::fake()->create('bulletin.pdf', 120, 'application/pdf');
        $apply1 = $this->postJson('/api/public/registration/apply', [
            'student_code'       => 'G100001',
            'first_name'         => 'Salma',
            'last_name'          => 'Alami',
            'date_of_birth'      => '2010-03-10',
            'gender'             => 'f',
            'email'              => 'salma.alami@example.com',
            'requested_class_id' => $this->classA->id,
            'parent_first_name'  => 'Rachid',
            'parent_last_name'   => 'Alami',
            'parent_email'       => 'rachid.alami@example.com',
            'parent_phone'       => '0622334455',
            'documents'          => [$pdf],
            'document_labels'    => ['Bulletin S1'],
        ])->assertStatus(201);

        $ref1 = $apply1->json('data.reference_number');
        $this->assertStringStartsWith('PRE-2026-', $ref1);

        $app1 = RegistrationApplication::where('reference_number', $ref1)->firstOrFail();
        $this->assertCount(1, $app1->documents);
        Storage::disk('local')->assertExists($app1->documents[0]['path']);

        // Non-admin CANNOT access private document -> 403; Admin CAN stream it -> 200
        $this->actingAs($this->student)->get("/api/admin/registrations/applications/{$app1->id}/documents/0")->assertStatus(403);
        $this->actingAs($this->admin)->get("/api/admin/registrations/applications/{$app1->id}/documents/0")->assertStatus(200);

        // 8. Cannot confirm admission BEFORE student passes the admission test -> 422
        $this->actingAs($this->admin)
            ->postJson("/api/admin/registrations/applications/{$app1->id}/approve")
            ->assertStatus(422);

        // 9. Admin schedules admission test -> public tracking shows convocation date & location
        $this->actingAs($this->admin)
            ->postJson("/api/admin/registrations/applications/{$app1->id}/schedule-test", [
                'test_date'     => now()->addDays(5)->toIso8601String(),
                'test_location' => 'Salle 104 — Campus Principal',
                'admin_notes'   => 'Apportez votre pièce d\'identité.',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'test_scheduled');

        $this->postJson('/api/public/registration/track', [
            'reference_number' => $ref1,
            'student_code'     => 'WRONG',
        ])->assertStatus(404);

        $this->postJson('/api/public/registration/track', [
            'reference_number' => $ref1,
            'student_code'     => 'G100001',
        ])->assertStatus(200)
          ->assertJsonPath('data.status', 'test_scheduled')
          ->assertJsonPath('data.test_location', 'Salle 104 — Campus Principal');

        // 10. Admin records passing test score -> status becomes 'test_passed'
        $this->actingAs($this->admin)
            ->postJson("/api/admin/registrations/applications/{$app1->id}/record-test", [
                'test_score'  => 16.5,
                'test_passed' => true,
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'test_passed')
            ->assertJsonPath('data.test_score', 16.5);

        // 11. Admin confirms final admission -> creates Student + Parent + marks whitelist used
        $approve1 = $this->actingAs($this->admin)
            ->postJson("/api/admin/registrations/applications/{$app1->id}/approve", [
                'admin_notes' => 'Test réussi et admission confirmée !',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'approved')
            ->assertJsonPath('credentials.student.created', true)
            ->assertJsonPath('credentials.parent.created', true);

        $parentId = $approve1->json('credentials.parent.id');
        $student1 = User::where('email', 'salma.alami@example.com')->firstOrFail();
        $this->assertEquals($this->classA->id, $student1->degree_id);
        $this->assertEquals($parentId, $student1->student_parent_id);
        $this->assertTrue(EligibleStudentWhitelist::where('student_code', 'G100001')->firstOrFail()->is_used);

        // 12. Sibling pre-registers with SAME parent_email, passes test -> confirmation LINKS existing Parent (no duplicate!)
        $apply2 = $this->postJson('/api/public/registration/apply', [
            'student_code'       => 'G100002',
            'first_name'         => 'Omar',
            'last_name'          => 'Alami',
            'date_of_birth'      => '2011-08-22',
            'gender'             => 'm',
            'email'              => 'omar.alami@example.com',
            'requested_class_id' => $this->classA->id,
            'parent_first_name'  => 'Rachid',
            'parent_last_name'   => 'Alami',
            'parent_email'       => 'rachid.alami@example.com',
            'parent_phone'       => '0622334455',
        ])->assertStatus(201);

        $app2 = RegistrationApplication::where('reference_number', $apply2->json('data.reference_number'))->firstOrFail();

        $this->actingAs($this->admin)
            ->postJson("/api/admin/registrations/applications/{$app2->id}/record-test", [
                'test_score'  => 15.0,
                'test_passed' => true,
            ])
            ->assertStatus(200);

        $this->actingAs($this->admin)
            ->postJson("/api/admin/registrations/applications/{$app2->id}/approve")
            ->assertStatus(200)
            ->assertJsonPath('credentials.student.created', true)
            ->assertJsonPath('credentials.parent.created', false)
            ->assertJsonPath('credentials.parent.id', $parentId);

        $this->assertEquals(1, User::where('email', 'rachid.alami@example.com')->count());
        $student2 = User::where('email', 'omar.alami@example.com')->firstOrFail();
        $this->assertEquals($parentId, $student2->student_parent_id);
    }

    public function test_public_apply_endpoint_enforces_rate_limiting_5_per_10_minutes(): void
    {
        Cache::flush();

        // Closed period still goes through throttle:5,10 -> 5 attempts get 403, 6th gets 429
        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/public/registration/apply', [
                'student_code'       => "G0000{$i}",
                'first_name'         => 'Test',
                'last_name'          => 'Spam',
                'date_of_birth'      => '2010-01-01',
                'gender'             => 'm',
                'email'              => "spam{$i}@example.com",
                'requested_class_id' => $this->classA->id,
                'parent_first_name'  => 'Parent',
                'parent_last_name'   => 'Spam',
                'parent_email'       => "pspam{$i}@example.com",
                'parent_phone'       => '0600000000',
            ])->assertStatus(403);
        }

        $this->postJson('/api/public/registration/apply', [
            'student_code'       => 'G00009',
            'first_name'         => 'Test',
            'last_name'          => 'Spam',
            'date_of_birth'      => '2010-01-01',
            'gender'             => 'm',
            'email'              => 'spam9@example.com',
            'requested_class_id' => $this->classA->id,
            'parent_first_name'  => 'Parent',
            'parent_last_name'   => 'Spam',
            'parent_email'       => 'pspam9@example.com',
            'parent_phone'       => '0600000000',
        ])->assertStatus(429);
    }
}
