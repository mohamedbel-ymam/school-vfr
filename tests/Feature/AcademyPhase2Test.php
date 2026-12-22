<?php

namespace Tests\Feature;

use App\Models\AcademySession;
use App\Models\AcademyTaskSubmission;
use App\Models\AcademyTrack;
use App\Models\AllowedStudent;
use App\Models\Degree;
use App\Models\Group;
use App\Models\InfoSessionEnrollment;
use App\Models\User;
use Database\Seeders\AcademyTracksSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class AcademyPhase2Test extends TestCase
{
    use RefreshDatabase;

    protected Degree $degree;
    protected Group $groupA;
    protected User $teacher;
    protected User $student1;
    protected User $student2;
    protected User $regularStudent;

    protected function setUp(): void
    {
        parent::setUp();

        foreach (['admin', 'superadmin', 'teacher', 'student', 'parent'] as $r) {
            Role::firstOrCreate(['name' => $r, 'guard_name' => 'web']);
        }

        $this->degree = Degree::firstOrCreate(['slug' => 'tronc-commun'], ['name' => 'Tronc Commun']);
        $this->groupA = Group::create([
            'degree_id'    => $this->degree->id,
            'name'         => 'TC Info — Groupe 1',
            'slug'         => 'tc-info-g1',
            'max_capacity' => 12,
        ]);

        $this->teacher = User::factory()->create([
            'email'                   => 'prof.live@takwa.com',
            'has_informatique_access' => true,
        ]);
        $this->teacher->syncRoleEverywhere('teacher');

        $this->student1 = $this->createApprovedInfoStudent('Youssef', 'Alami', 'youssef.alami@takwa.com');
        $this->student2 = $this->createApprovedInfoStudent('Salma', 'Chraibi', 'salma.chraibi@takwa.com');

        // Regular student NOT enrolled in Informatique
        $this->regularStudent = User::factory()->create([
            'firstname'       => 'Omar',
            'lastname'        => 'Normal',
            'email'           => 'omar.normal@takwa.com',
            'degree_id'       => $this->degree->id,
            'group_id'        => $this->groupA->id,
            'is_approved'     => true,
            'approval_status' => 'approved',
        ]);
        $this->regularStudent->syncRoleEverywhere('student');
        $this->groupA->students()->attach($this->regularStudent->id, ['role' => 'student']);

        // Seed both JSON tracks from database/data/web_track.json & python_track.json
        $this->seed(AcademyTracksSeeder::class);
    }

    protected function createApprovedInfoStudent(string $first, string $last, string $email): User
    {
        $student = User::factory()->create([
            'firstname'       => $first,
            'lastname'        => $last,
            'email'           => $email,
            'degree_id'       => $this->degree->id,
            'group_id'        => $this->groupA->id,
            'is_approved'     => true,
            'approval_status' => 'approved',
        ]);
        $student->syncRoleEverywhere('student');
        $this->groupA->students()->attach($student->id, ['role' => 'student']);

        $wl = AllowedStudent::create([
            'first_name'         => $first,
            'last_name'          => $last,
            'full_name'          => "{$first} {$last}",
            'normalized_name'    => strtolower("{$first} {$last}"),
            'degree_id'          => $this->degree->id,
            'status'             => AllowedStudent::STATUS_APPROVED,
            'claimed_by_user_id' => $student->id,
        ]);

        InfoSessionEnrollment::create([
            'allowed_student_id' => $wl->id,
            'user_id'            => $student->id,
            'first_name'         => $first,
            'last_name'          => $last,
            'email'              => $email,
            'phone'              => '06' . rand(10000000, 99999999),
            'degree_id'          => $this->degree->id,
            'parent_name'        => "Parent {$last}",
            'parent_email'       => "parent.{$last}@example.com",
            'assigned_group_id'  => $this->groupA->id,
            'status'             => InfoSessionEnrollment::STATUS_APPROVED,
        ]);

        return $student;
    }

    public function test_seeder_loads_web_and_python_tracks_idempotently(): void
    {
        $this->assertDatabaseCount('academy_tracks', 2);
        $this->assertDatabaseCount('academy_sessions', 22);
        $this->assertDatabaseCount('academy_session_tasks', 88);

        // Running seeder a second time produces zero duplicates
        $this->seed(AcademyTracksSeeder::class);

        $this->assertDatabaseCount('academy_tracks', 2);
        $this->assertDatabaseCount('academy_sessions', 22);
        $this->assertDatabaseCount('academy_session_tasks', 88);
    }

    public function test_non_informatique_student_is_strictly_blocked_from_student_academy(): void
    {
        $w1 = AcademyTrack::where('slug', 'web-html-css')
            ->firstOrFail()
            ->sessions()
            ->where('order_index', 1)
            ->firstOrFail();

        // Even if teacher unlocks W1 for Group A, regularStudent is still strictly blocked
        $this->actingAs($this->teacher)
            ->putJson("/api/academy/teacher/sessions/{$w1->id}/access", [
                'scope_type' => 'group',
                'target_id'  => $this->groupA->id,
                'status'     => 'unlocked',
            ])
            ->assertOk();

        $this->actingAs($this->regularStudent)
            ->getJson('/api/academy/student/access')
            ->assertOk()
            ->assertJsonPath('eligible', false);

        $this->actingAs($this->regularStudent)
            ->getJson('/api/academy/student/tracks')
            ->assertStatus(403)
            ->assertJsonPath('code', 'not_enrolled_informatique');

        $this->actingAs($this->regularStudent)
            ->getJson("/api/academy/student/sessions/{$w1->id}")
            ->assertStatus(403);
    }

    public function test_student_view_hides_teacher_guide_and_riddle_answer_and_awards_xp_on_live_podium(): void
    {
        /** @var AcademySession $w1 */
        $w1 = AcademyTrack::where('slug', 'web-html-css')
            ->firstOrFail()
            ->sessions()
            ->where('order_index', 1)
            ->firstOrFail();

        // Locked by default -> 403
        $this->actingAs($this->student1)
            ->getJson("/api/academy/student/sessions/{$w1->id}")
            ->assertStatus(403);

        // Teacher unlocks W1 for Group A
        $this->actingAs($this->teacher)
            ->putJson("/api/academy/teacher/sessions/{$w1->id}/access", [
                'scope_type' => 'group',
                'target_id'  => $this->groupA->id,
                'status'     => 'unlocked',
            ])
            ->assertOk();

        // Student opens W1 -> zero secret leaks!
        $sessionRes = $this->actingAs($this->student1)
            ->getJson("/api/academy/student/sessions/{$w1->id}")
            ->assertOk()
            ->assertJsonMissingPath('session.teacher_guide')
            ->assertJsonMissingPath('session.logic_riddle.accepted_answers')
            ->assertJsonPath('session.logic_riddle.solved', false)
            ->assertJsonPath('session.logic_riddle.explanation', null);

        $this->assertNotEmpty($sessionRes->json('session.student_memo'));
        $this->assertCount(4, $sessionRes->json('session.tasks'));

        // Wrong riddle answer -> 0 XP
        $this->actingAs($this->student1)
            ->postJson("/api/academy/student/sessions/{$w1->id}/riddle", ['answer' => '999'])
            ->assertOk()
            ->assertJsonPath('data.is_correct', false)
            ->assertJsonPath('data.xp_awarded', 0);

        $this->assertSame(0, (int) $this->student1->fresh()->academy_xp_points);

        // Student 1 solves riddle ("042") -> +30 XP, Rank #1, explanation revealed
        $this->actingAs($this->student1)
            ->postJson("/api/academy/student/sessions/{$w1->id}/riddle", ['answer' => '042'])
            ->assertOk()
            ->assertJsonPath('data.is_correct', true)
            ->assertJsonPath('data.xp_awarded', 30)
            ->assertJsonPath('data.rank', 1);

        $this->assertSame(30, (int) $this->student1->fresh()->academy_xp_points);

        // Re-submitting same right answer cannot farm XP twice!
        $this->actingAs($this->student1)
            ->postJson("/api/academy/student/sessions/{$w1->id}/riddle", ['answer' => '042'])
            ->assertOk()
            ->assertJsonPath('data.already_solved', true)
            ->assertJsonPath('data.xp_awarded', 0);

        $this->assertSame(30, (int) $this->student1->fresh()->academy_xp_points);

        // Student 2 solves riddle second -> Rank #2
        $this->actingAs($this->student2)
            ->postJson("/api/academy/student/sessions/{$w1->id}/riddle", ['answer' => '042'])
            ->assertOk()
            ->assertJsonPath('data.rank', 2);

        // Teacher Live Mode shows private 15-min teacher_guide AND live Top 3 podium in order!
        $this->actingAs($this->teacher)
            ->getJson("/api/academy/teacher/sessions/{$w1->id}/live?group_id={$this->groupA->id}")
            ->assertOk()
            ->assertJsonPath('session.teacher_guide.duration_minutes', 15)
            ->assertJsonPath('podium.solved_count', 2)
            ->assertJsonPath('podium.top3.0.student_id', $this->student1->id)
            ->assertJsonPath('podium.top3.1.student_id', $this->student2->id);
    }

    public function test_full_task_submission_validation_queue_feedback_and_idempotent_xp(): void
    {
        $w1 = AcademyTrack::where('slug', 'web-html-css')
            ->firstOrFail()
            ->sessions()
            ->where('order_index', 1)
            ->firstOrFail();

        $task = $w1->tasks()->where('order_index', 1)->firstOrFail(); // 50 XP

        $this->actingAs($this->teacher)
            ->putJson("/api/academy/teacher/sessions/{$w1->id}/access", [
                'scope_type' => 'group',
                'target_id'  => $this->groupA->id,
                'status'     => 'unlocked',
            ])
            ->assertOk();

        // 1. Student submits task
        $subRes = $this->actingAs($this->student1)
            ->postJson("/api/academy/student/tasks/{$task->id}/submit", [
                'submission_text' => '<h1>Mon site</h1>',
            ])
            ->assertOk()
            ->assertJsonPath('data.status', AcademyTaskSubmission::STATUS_PENDING_REVIEW);

        $subId = $subRes->json('data.id');

        // Appears in Teacher Live Queue
        $this->actingAs($this->teacher)
            ->getJson("/api/academy/teacher/sessions/{$w1->id}/live?group_id={$this->groupA->id}")
            ->assertOk()
            ->assertJsonPath('queue.pending_count', 1)
            ->assertJsonPath('queue.pending.0.id', $subId);

        // 2. Teacher sends back with comment (`needs_revision`)
        $this->actingAs($this->teacher)
            ->postJson("/api/academy/teacher/submissions/{$subId}/review", [
                'decision' => 'reject',
                'feedback' => 'Il manque les deux paragraphes <p> !',
            ])
            ->assertOk();

        $this->actingAs($this->student1)
            ->getJson("/api/academy/student/sessions/{$w1->id}")
            ->assertOk()
            ->assertJsonPath('session.tasks.0.submission.status', AcademyTaskSubmission::STATUS_NEEDS_REVISION)
            ->assertJsonPath('session.tasks.0.submission.teacher_feedback', 'Il manque les deux paragraphes <p> !');

        // 3. After mandatory 5-minute revision cooldown, student resubmits corrected code
        $this->travel(301)->seconds();

        $this->actingAs($this->student1)
            ->postJson("/api/academy/student/tasks/{$task->id}/submit", [
                'submission_text' => '<h1>Mon site</h1><p>P1</p><p>P2</p>',
            ])
            ->assertOk()
            ->assertJsonPath('data.status', AcademyTaskSubmission::STATUS_PENDING_REVIEW);

        // 4. Teacher validates in 1 click -> +50 XP immediately!
        $this->actingAs($this->teacher)
            ->postJson("/api/academy/teacher/submissions/{$subId}/review", [
                'decision' => 'validate',
            ])
            ->assertOk()
            ->assertJsonPath('data.xp_delta', 50)
            ->assertJsonPath('data.student_xp', 50);

        $this->assertSame(50, (int) $this->student1->fresh()->academy_xp_points);

        // 5. Re-validating same submission never double-credits XP
        $this->actingAs($this->teacher)
            ->postJson("/api/academy/teacher/submissions/{$subId}/review", [
                'decision' => 'validate',
            ])
            ->assertOk()
            ->assertJsonPath('data.xp_delta', 0)
            ->assertJsonPath('data.student_xp', 50);

        $this->assertSame(50, (int) $this->student1->fresh()->academy_xp_points);
    }
}
