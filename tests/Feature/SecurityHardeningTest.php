<?php

namespace Tests\Feature;

use App\Models\Degree;
use App\Models\Subject;
use App\Models\Test;
use App\Models\TestAssignment;
use App\Models\TestAttempt;
use App\Models\TestQuestion;
use App\Models\Timetable;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class SecurityHardeningTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        foreach (['superadmin', 'admin', 'teacher', 'student', 'parent', 'boursier'] as $r) {
            Role::findOrCreate($r);
        }
    }

    public function test_non_admin_cannot_access_scanned_attendance_endpoints(): void
    {
        $degree = Degree::create(['name' => '3AC', 'slug' => '3ac-sec']);
        $student = User::factory()->create(['role' => 'student', 'degree_id' => $degree->id]);
        $student->assignRole('student');

        $this->actingAs($student)
            ->getJson("/api/attendances/weekly-sheet/data?degree_id={$degree->id}")
            ->assertStatus(403);

        $this->actingAs($student)
            ->postJson('/api/attendances/confirm-scan', ['records' => []])
            ->assertStatus(403);

        $this->actingAs($student)
            ->get("/attendances/weekly-sheet/pdf?degree_id={$degree->id}")
            ->assertStatus(403);
    }

    public function test_parent_cannot_access_another_parents_child_via_idor(): void
    {
        $degree = Degree::create(['name' => 'TC', 'slug' => 'tc-sec']);

        $parentA = User::factory()->create(['role' => 'parent']);
        $parentA->assignRole('parent');

        $parentB = User::factory()->create(['role' => 'parent']);
        $parentB->assignRole('parent');

        $childB = User::factory()->create([
            'role'              => 'student',
            'degree_id'         => $degree->id,
            'student_parent_id' => $parentB->id,
        ]);
        $childB->assignRole('student');

        $this->actingAs($parentA)
            ->getJson("/api/parent/children/{$childB->id}/grades")
            ->assertStatus(403);

        $this->actingAs($parentA)
            ->getJson("/api/parent/children/{$childB->id}/ratings")
            ->assertStatus(403);

        $this->actingAs($parentA)
            ->getJson("/api/parent/emploi-du-temps?child_id={$childB->id}")
            ->assertStatus(403);

        $this->actingAs($parentA)
            ->getJson("/api/parent/monthly-plans?child_id={$childB->id}")
            ->assertStatus(403);
    }

    public function test_teacher_cannot_grade_unassigned_degree_or_subject_or_impersonate(): void
    {
        $degreeA = Degree::create(['name' => 'Deg A', 'slug' => 'deg-a-sec']);
        $degreeB = Degree::create(['name' => 'Deg B', 'slug' => 'deg-b-sec']);
        $math    = Subject::create(['name' => 'Mathématiques']);
        $physics = Subject::create(['name' => 'Physique']);

        $teacherA = User::factory()->create(['role' => 'teacher', 'subject_id' => $math->id]);
        $teacherA->assignRole('teacher');

        $teacherB = User::factory()->create(['role' => 'teacher', 'subject_id' => $physics->id]);
        $teacherB->assignRole('teacher');

        Timetable::create([
            'degree_id'   => $degreeA->id,
            'subject_id'  => $math->id,
            'teacher_id'  => $teacherA->id,
            'day_of_week' => 1,
            'start_time'  => '08:00:00',
            'end_time'    => '09:00:00',
        ]);

        $studentA = User::factory()->create(['role' => 'student', 'degree_id' => $degreeA->id]);
        $studentA->assignRole('student');

        $studentB = User::factory()->create(['role' => 'student', 'degree_id' => $degreeB->id]);
        $studentB->assignRole('student');

        // Unassigned degree -> 403
        $this->actingAs($teacherA)->postJson('/api/enseignant/grades', [
            'student_id' => $studentB->id,
            'subject_id' => $math->id,
            'term'       => 'S1',
            'exam_type'  => 'DS',
            'score'      => 14,
            'max_score'  => 20,
        ])->assertStatus(403);

        // Unassigned subject -> 403
        $this->actingAs($teacherA)->postJson('/api/enseignant/grades', [
            'student_id' => $studentA->id,
            'subject_id' => $physics->id,
            'term'       => 'S1',
            'exam_type'  => 'DS',
            'score'      => 14,
            'max_score'  => 20,
        ])->assertStatus(403);

        // Assigned degree & subject: teacher_id spoofing is forced to auth user
        $res = $this->actingAs($teacherA)->postJson('/api/enseignant/grades', [
            'student_id' => $studentA->id,
            'subject_id' => $math->id,
            'teacher_id' => $teacherB->id, // spoofing attempt
            'term'       => 'S1',
            'exam_type'  => 'DS',
            'score'      => 16,
            'max_score'  => 20,
        ])->assertStatus(201);

        $this->assertEquals($teacherA->id, $res->json('teacher_id'));
    }

    public function test_teacher_cannot_access_or_mutate_another_teachers_test(): void
    {
        $teacherA = User::factory()->create(['role' => 'teacher']);
        $teacherA->assignRole('teacher');
        $teacherB = User::factory()->create(['role' => 'teacher']);
        $teacherB->assignRole('teacher');

        $testB = Test::create([
            'teacher_id'          => $teacherB->id,
            'title'               => 'Secret Exam',
            'global_time_minutes' => 30,
            'total_questions'     => 5,
            'grade_value'         => 20,
            'is_active'           => false,
        ]);

        $this->actingAs($teacherA)->getJson("/api/enseignant/tests/{$testB->id}")->assertStatus(403);
        $this->actingAs($teacherA)->postJson("/api/enseignant/tests/{$testB->id}/activate")->assertStatus(403);
        $this->actingAs($teacherA)->getJson("/api/enseignant/tests/{$testB->id}/results")->assertStatus(403);
        $this->actingAs($teacherA)->deleteJson("/api/enseignant/tests/{$testB->id}")->assertStatus(403);
    }

    public function test_student_test_attempt_hides_correct_answer_and_blocks_resubmission(): void
    {
        $teacher = User::factory()->create(['role' => 'teacher']);
        $teacher->assignRole('teacher');

        $student1 = User::factory()->create(['role' => 'student']);
        $student1->assignRole('student');
        $student2 = User::factory()->create(['role' => 'student']);
        $student2->assignRole('student');

        $test = Test::create([
            'teacher_id'          => $teacher->id,
            'title'               => 'Quiz 1',
            'global_time_minutes' => 30,
            'total_questions'     => 1,
            'grade_value'         => 20,
            'is_active'           => true,
        ]);

        // Test XSS sanitization when teacher creates a question
        $qRes = $this->actingAs($teacher)->postJson("/api/enseignant/tests/{$test->id}/questions", [
            'statement'     => '<p>2 + 2 = ?</p><script>alert("xss")</script>',
            'options'       => ['3', '4'],
            'correct_index' => 1,
        ])->assertStatus(201);

        $this->assertStringNotContainsString('<script>', (string) $qRes->json('statement'));
        $questionId = $qRes->json('id');

        TestAssignment::create(['test_id' => $test->id, 'student_id' => $student1->id]);

        $start = $this->actingAs($student1)->postJson("/api/eleve/tests/{$test->id}/start")->assertStatus(200);
        $attemptId = $start->json('attempt_id');

        // Student 2 cannot access Student 1's attempt
        $this->actingAs($student2)->getJson("/api/eleve/attempts/{$attemptId}")->assertStatus(403);

        // Student 1 loads attempt: correct_answer MUST NOT be present
        $attemptData = $this->actingAs($student1)->getJson("/api/eleve/attempts/{$attemptId}")->assertStatus(200);
        $this->assertArrayNotHasKey('correct_answer', $attemptData->json('questions.0'));

        // Save answer + submit once succeeds
        $this->actingAs($student1)->postJson("/api/eleve/attempts/{$attemptId}/answer", [
            'question_id' => $questionId,
            'answer'      => 1,
        ])->assertStatus(200);

        $this->actingAs($student1)->postJson("/api/eleve/attempts/{$attemptId}/submit")
            ->assertStatus(200)
            ->assertJson(['score' => 20]);

        // Second submission is blocked with 409
        $this->actingAs($student1)->postJson("/api/eleve/attempts/{$attemptId}/submit")
            ->assertStatus(409);
    }

    public function test_homework_blocks_html_script_uploads(): void
    {
        $degree = Degree::create(['name' => '1BAC', 'slug' => '1bac-sec']);
        $subject = Subject::create(['name' => 'SVT']);
        $teacher = User::factory()->create(['role' => 'teacher', 'subject_id' => $subject->id]);
        $teacher->assignRole('teacher');

        Timetable::create([
            'degree_id'   => $degree->id,
            'subject_id'  => $subject->id,
            'teacher_id'  => $teacher->id,
            'day_of_week' => 2,
            'start_time'  => '10:00:00',
            'end_time'    => '11:00:00',
        ]);

        $malicious = UploadedFile::fake()->createWithContent('evil.html', '<script>alert(1)</script>');

        $this->actingAs($teacher)->postJson('/api/enseignant/devoirs', [
            'title'     => 'Devoir XSS',
            'degree_id' => $degree->id,
            'file'      => $malicious,
        ])->assertStatus(422)
          ->assertJsonValidationErrors(['file']);
    }

    public function test_login_rate_limiter_cannot_be_bypassed_with_dummy_email(): void
    {
        \Illuminate\Support\Facades\Cache::flush();

        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/connexion', [
                'login'    => 'victim@school.test',
                'email'    => "bypass{$i}@attacker.test",
                'password' => 'wrong-password',
            ])->assertStatus(401);
        }

        // 6th attempt with same `login` and yet another dummy `email` MUST be throttled (429)
        $this->postJson('/api/connexion', [
            'login'    => 'victim@school.test',
            'email'    => 'bypass999@attacker.test',
            'password' => 'wrong-password',
        ])->assertStatus(429);
    }

    public function test_admin_cannot_delete_self_or_superadmin(): void
    {
        $super = User::factory()->create(['role' => 'superadmin']);
        $super->assignRole('superadmin');

        $admin = User::factory()->create(['role' => 'admin']);
        $admin->assignRole('admin');

        $this->actingAs($admin)->deleteJson("/api/admin/users/{$admin->id}")->assertStatus(422);
        $this->actingAs($admin)->deleteJson("/api/admin/users/{$super->id}")->assertStatus(403);
        $this->actingAs($admin)->putJson("/api/admin/users/{$super->id}", ['firstname' => 'Hacked'])->assertStatus(403);
    }
}
