<?php

namespace Tests\Feature;

use App\Models\AcademyHelpResource;
use App\Models\AcademySession;
use App\Models\AcademySessionAccess;
use App\Models\AcademySessionTask;
use App\Models\AcademyTaskSubmission;
use App\Models\AcademyTrack;
use App\Models\AcademyXpPenalty;
use App\Models\AllowedStudent;
use App\Models\Degree;
use App\Models\Group;
use App\Models\InfoSessionEnrollment;
use App\Models\User;
use Database\Seeders\AcademyTracksSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class AcademyCooldownFraudDocsTest extends TestCase
{
    use RefreshDatabase;

    protected Degree $degree;
    protected Group $group;
    protected User $teacher;
    protected User $student;
    protected AcademySession $session;
    protected AcademySessionTask $task;

    protected function setUp(): void
    {
        parent::setUp();

        foreach (['admin', 'superadmin', 'teacher', 'student', 'parent'] as $r) {
            Role::firstOrCreate(['name' => $r, 'guard_name' => 'web']);
        }

        $this->degree = Degree::firstOrCreate(['slug' => 'tronc-commun'], ['name' => 'Tronc Commun']);
        $this->group = Group::create([
            'degree_id'    => $this->degree->id,
            'name'         => 'TC Info — Groupe 1',
            'slug'         => 'tc-cooldown-g1',
            'max_capacity' => 12,
        ]);

        $this->teacher = User::factory()->create([
            'email'                   => 'prof.info@takwa.com',
            'has_informatique_access' => true,
        ]);
        $this->teacher->syncRoleEverywhere('teacher');

        // Approved Informatique student starting at 0 XP
        $this->student = User::factory()->create([
            'firstname'         => 'Youssef',
            'lastname'          => 'Amrani',
            'email'             => 'youssef.amrani@takwa.com',
            'degree_id'         => $this->degree->id,
            'group_id'          => $this->group->id,
            'is_approved'       => true,
            'approval_status'   => 'approved',
            'academy_xp_points' => 0,
        ]);
        $this->student->syncRoleEverywhere('student');
        $this->group->students()->attach($this->student->id, ['role' => 'student']);

        $wl = AllowedStudent::create([
            'first_name'         => 'Youssef',
            'last_name'          => 'Amrani',
            'full_name'          => 'Youssef Amrani',
            'normalized_name'    => 'youssef amrani',
            'degree_id'          => $this->degree->id,
            'status'             => AllowedStudent::STATUS_APPROVED,
            'claimed_by_user_id' => $this->student->id,
        ]);

        InfoSessionEnrollment::create([
            'allowed_student_id' => $wl->id,
            'user_id'            => $this->student->id,
            'first_name'         => 'Youssef',
            'last_name'          => 'Amrani',
            'email'              => 'youssef.amrani@takwa.com',
            'phone'              => '0612345678',
            'degree_id'          => $this->degree->id,
            'parent_name'        => 'Parent Amrani',
            'parent_email'       => 'parent.amrani@example.com',
            'assigned_group_id'  => $this->group->id,
            'status'             => InfoSessionEnrollment::STATUS_APPROVED,
        ]);

        $track = AcademyTrack::create([
            'title'      => 'Web Test',
            'slug'       => 'web-cooldown-test',
            'language'   => 'html_css',
            'created_by' => $this->teacher->id,
        ]);

        $this->session = AcademySession::create([
            'track_id'     => $track->id,
            'title'        => 'W1 : Bases HTML',
            'slug'         => 'w1-bases-html-test',
            'order_index'  => 1,
            'logic_riddle' => [
                'title'            => 'Le code du cadenas',
                'question'         => 'Quel est le code ?',
                'accepted_answers' => ['042'],
                'explanation'      => '042 est la bonne réponse.',
                'xp_reward'        => 30,
            ],
        ]);

        $this->task = AcademySessionTask::create([
            'academy_session_id' => $this->session->id,
            'title'              => 'Mise en valeur & Lien',
            'description'        => 'Ajouter un lien <a> vers un site.',
            'tier'               => AcademySessionTask::TIER_ESSENTIEL,
            'xp_reward'          => 50,
            'order_index'        => 1,
        ]);

        AcademySessionAccess::create([
            'academy_session_id' => $this->session->id,
            'scope_type'         => AcademySessionAccess::SCOPE_GROUP,
            'group_id'           => $this->group->id,
            'status'             => AcademySessionAccess::STATUS_UNLOCKED,
            'updated_by'         => $this->teacher->id,
        ]);
    }

    public function test_task_revision_enforces_mandatory_five_minute_cooldown(): void
    {
        // 1. Student submits the task
        $this->actingAs($this->student)
            ->postJson("/api/academy/student/tasks/{$this->task->id}/submit", [
                'submission_text' => '<a href="google.com">Google</a>',
            ])
            ->assertOk();

        $submission = AcademyTaskSubmission::where('academy_task_id', $this->task->id)
            ->where('student_id', $this->student->id)
            ->firstOrFail();

        // 2. Teacher rejects with feedback -> starts 5-min cooldown
        $this->actingAs($this->teacher)
            ->postJson("/api/academy/teacher/submissions/{$submission->id}/review", [
                'decision' => 'reject',
                'feedback' => 'Ajoute https:// devant ton lien.',
            ])
            ->assertOk();

        $submission->refresh();
        $this->assertEquals(AcademyTaskSubmission::STATUS_NEEDS_REVISION, $submission->status);
        $this->assertNotNull($submission->resubmit_available_at);

        // 3. Immediate resubmission is blocked with HTTP 429
        $blocked = $this->actingAs($this->student)
            ->postJson("/api/academy/student/tasks/{$this->task->id}/submit", [
                'submission_text' => '<a href="https://google.com">Google</a>',
            ])
            ->assertStatus(429)
            ->assertJsonPath('code', 'task_revision_cooldown');

        $this->assertGreaterThan(250, (int) $blocked->json('cooldown_remaining_seconds'));

        // 4. Session detail payload also exposes cooldown_remaining_seconds
        $detail = $this->actingAs($this->student)
            ->getJson("/api/academy/student/sessions/{$this->session->id}")
            ->assertOk();
        $this->assertGreaterThan(250, (int) $detail->json('session.tasks.0.submission.cooldown_remaining_seconds'));

        // 5. After 5 minutes + 1 second, student can resubmit cleanly
        $this->travel(301)->seconds();

        $this->actingAs($this->student)
            ->postJson("/api/academy/student/tasks/{$this->task->id}/submit", [
                'submission_text' => '<a href="https://google.com">Google</a>',
            ])
            ->assertOk()
            ->assertJsonPath('data.status', AcademyTaskSubmission::STATUS_PENDING_REVIEW);
    }

    public function test_riddle_enforces_one_minute_cooldown_after_five_failed_attempts(): void
    {
        // Attempts 1..4: wrong answers, no cooldown yet
        for ($i = 1; $i <= 4; $i++) {
            $resp = $this->actingAs($this->student)
                ->postJson("/api/academy/student/sessions/{$this->session->id}/riddle", [
                    'answer' => "wrong-$i",
                ])
                ->assertOk()
                ->assertJsonPath('data.is_correct', false)
                ->assertJsonPath('data.attempts_remaining', 5 - $i);

            $this->assertSame(0, (int) $resp->json('data.cooldown_remaining_seconds'));
        }

        // Attempt 5: wrong answer triggers 1-minute cooldown
        $fifth = $this->actingAs($this->student)
            ->postJson("/api/academy/student/sessions/{$this->session->id}/riddle", [
                'answer' => 'wrong-5',
            ])
            ->assertOk()
            ->assertJsonPath('data.is_correct', false)
            ->assertJsonPath('data.attempts_remaining', 0);

        $this->assertGreaterThan(50, (int) $fifth->json('data.cooldown_remaining_seconds'));

        // Attempt 6 immediately: blocked with HTTP 429
        $this->actingAs($this->student)
            ->postJson("/api/academy/student/sessions/{$this->session->id}/riddle", [
                'answer' => '042',
            ])
            ->assertStatus(429)
            ->assertJsonPath('code', 'riddle_cooldown');

        // After 61 seconds, student can submit the right answer and earn XP
        $this->travel(61)->seconds();

        $this->actingAs($this->student)
            ->postJson("/api/academy/student/sessions/{$this->session->id}/riddle", [
                'answer' => '042',
            ])
            ->assertOk()
            ->assertJsonPath('data.is_correct', true)
            ->assertJsonPath('data.xp_awarded', 30);

        $this->student->refresh();
        $this->assertSame(30, (int) $this->student->academy_xp_points);
    }

    public function test_teacher_fraud_sanction_deducts_double_xp_and_allows_negative_balance(): void
    {
        // Student starts at 0 XP
        $this->assertSame(0, (int) $this->student->academy_xp_points);

        // 1. Student submits a 50 XP task
        $this->actingAs($this->student)
            ->postJson("/api/academy/student/tasks/{$this->task->id}/submit", [
                'submission_text' => 'copied code',
            ])
            ->assertOk();

        $submission = AcademyTaskSubmission::where('academy_task_id', $this->task->id)
            ->where('student_id', $this->student->id)
            ->firstOrFail();

        // 2. Teacher flags FRAUD on the 50 XP submission -> deducts 2 × 50 = 100 XP -> balance becomes -100 XP
        $this->actingAs($this->teacher)
            ->postJson("/api/academy/teacher/submissions/{$submission->id}/review", [
                'decision' => 'fraud',
                'feedback' => 'Copier-coller constaté.',
            ])
            ->assertOk()
            ->assertJsonPath('data.submission.fraud_penalty_xp', 100)
            ->assertJsonPath('data.xp_delta', -100)
            ->assertJsonPath('data.student_xp', -100);

        $this->student->refresh();
        $submission->refresh();

        $this->assertSame(-100, (int) $this->student->academy_xp_points);
        $this->assertTrue((bool) $submission->is_fraud);
        $this->assertSame(100, (int) $submission->fraud_penalty_xp);
        $this->assertNotNull($submission->resubmit_available_at);

        // 3. Teacher applies a standalone fraud sanction from the Teacher Dashboard (base 30 XP -> -60 XP -> -160 XP)
        $this->actingAs($this->teacher)
            ->postJson("/api/academy/teacher/students/{$this->student->id}/fraud-penalty", [
                'base_xp' => 30,
                'reason'  => 'Partage de réponses pendant l\'énigme.',
            ])
            ->assertStatus(201)
            ->assertJsonPath('data.penalty_xp', 60)
            ->assertJsonPath('data.academy_xp_points', -160);

        $this->student->refresh();
        $this->assertSame(-160, (int) $this->student->academy_xp_points);
        $this->assertSame(2, AcademyXpPenalty::where('student_id', $this->student->id)->count());

        // 4. Student overview reflects exact negative balance (no clamping to 0) & recent penalties
        $this->actingAs($this->student)
            ->getJson('/api/academy/student/tracks')
            ->assertOk()
            ->assertJsonPath('level_stats.xp_points', -160)
            ->assertJsonPath('level_stats.is_negative', true)
            ->assertJsonCount(2, 'recent_penalties');
    }

    public function test_paid_session_docs_are_seeded_f12_safe_and_cost_xp_without_debug_toggle(): void
    {
        // Seed both full tracks + targeted paid session documentation
        $this->seed(AcademyTracksSeeder::class);

        $webTrack = AcademyTrack::where('slug', 'web-html-css')->firstOrFail();
        $w1 = AcademySession::where('track_id', $webTrack->id)->where('order_index', 1)->firstOrFail();

        // Unlock W1 for the student's group (NOTE: debug_center is NOT opened!)
        AcademySessionAccess::create([
            'academy_session_id' => $w1->id,
            'scope_type'         => AcademySessionAccess::SCOPE_GROUP,
            'group_id'           => $this->group->id,
            'status'             => AcademySessionAccess::STATUS_UNLOCKED,
            'updated_by'         => $this->teacher->id,
        ]);

        // 1. Session payload returns seeded session_docs with content STRICTLY NULL (F12 anti-cheat)
        $res = $this->actingAs($this->student)
            ->getJson("/api/academy/student/sessions/{$w1->id}")
            ->assertOk();

        $docs = $res->json('session.session_docs');
        $this->assertNotEmpty($docs);
        $firstDoc = $docs[0];
        $this->assertSame(AcademyHelpResource::TYPE_SESSION_DOC, $firstDoc['type']);
        $this->assertFalse($firstDoc['is_unlocked']);
        $this->assertNull($firstDoc['content']);
        $this->assertGreaterThan(0, (int) $firstDoc['xp_cost']);

        // 2. With 0 XP (or negative XP), student CANNOT unlock the paid doc -> 422
        $this->actingAs($this->student)
            ->postJson("/api/academy/help/{$firstDoc['id']}/unlock")
            ->assertStatus(422);

        // 3. Give student 25 XP -> unlock succeeds atomically WITHOUT needing teacher debug toggle
        $this->student->forceFill(['academy_xp_points' => 25])->save();

        $unlockRes = $this->actingAs($this->student)
            ->postJson("/api/academy/help/{$firstDoc['id']}/unlock")
            ->assertOk()
            ->assertJsonPath('data.already_unlocked', false)
            ->assertJsonPath('data.resource.is_unlocked', true);

        $this->assertNotEmpty($unlockRes->json('data.resource.content'));
        $expectedRemaining = 25 - (int) $firstDoc['xp_cost'];
        $this->assertSame($expectedRemaining, (int) $unlockRes->json('data.academy_xp_points'));

        // 4. Unlocking the same doc a second time is idempotent and spends 0 additional XP
        $this->actingAs($this->student)
            ->postJson("/api/academy/help/{$firstDoc['id']}/unlock")
            ->assertOk()
            ->assertJsonPath('data.already_unlocked', true)
            ->assertJsonPath('data.academy_xp_points', $expectedRemaining);
    }

    public function test_teacher_can_lift_standalone_and_submission_fraud_and_restore_xp(): void
    {
        $this->student->forceFill(['academy_xp_points' => 40])->save();

        // 1. Standalone fraud penalty (-100 XP -> balance -60)
        $fraudRes = $this->actingAs($this->teacher)
            ->postJson("/api/academy/teacher/students/{$this->student->id}/fraud-penalty", [
                'base_xp' => 50,
                'reason'  => 'Erreur de signalement',
            ])
            ->assertCreated()
            ->assertJsonPath('data.academy_xp_points', -60);

        $penaltyId = $fraudRes->json('data.penalty.id');

        // Student cannot lift their own fraud -> 403
        $this->actingAs($this->student)
            ->deleteJson("/api/academy/teacher/penalties/{$penaltyId}")
            ->assertStatus(403);

        // Teacher lifts standalone fraud -> +100 XP refunded, back to 40 XP, penalty deleted
        $this->actingAs($this->teacher)
            ->deleteJson("/api/academy/teacher/penalties/{$penaltyId}")
            ->assertOk()
            ->assertJsonPath('data.refunded_xp', 100)
            ->assertJsonPath('data.academy_xp_points', 40);

        $this->assertSame(40, (int) $this->student->fresh()->academy_xp_points);
        $this->assertDatabaseMissing('academy_xp_penalties', ['id' => $penaltyId]);

        // 2. Submission-level fraud (-100 XP -> balance -60) lifted via lift-fraud endpoint
        $sub = $this->actingAs($this->student)
            ->postJson("/api/academy/student/tasks/{$this->task->id}/submit", [
                'submission_text' => '<h1>Mon Code</h1>',
            ])
            ->assertOk();

        $subId = $sub->json('data.id') ?? $sub->json('submission.id');

        $this->actingAs($this->teacher)
            ->postJson("/api/academy/teacher/submissions/{$subId}/review", [
                'decision' => 'fraud',
                'feedback' => 'Suspicion de copie',
                'base_xp'  => 50,
            ])
            ->assertOk()
            ->assertJsonPath('data.student_xp', -60);

        $this->actingAs($this->teacher)
            ->postJson("/api/academy/teacher/submissions/{$subId}/lift-fraud")
            ->assertOk()
            ->assertJsonPath('data.refunded_xp', 100)
            ->assertJsonPath('data.academy_xp_points', 40)
            ->assertJsonPath('data.submission.is_fraud', false)
            ->assertJsonPath('data.submission.fraud_penalty_xp', 0);

        $this->assertSame(40, (int) $this->student->fresh()->academy_xp_points);
        $this->assertSame(0, AcademyXpPenalty::where('student_id', $this->student->id)->count());
    }

    public function test_teacher_frauds_center_surfaces_penalties_even_after_resubmit_and_restores_xp_or_negative_balance(): void
    {
        $this->student->forceFill(['academy_xp_points' => 20])->save();

        // 1. Student submits a 50 XP task
        $this->actingAs($this->student)
            ->postJson("/api/academy/student/tasks/{$this->task->id}/submit", [
                'submission_text' => '<a href="https://example.com">Copie</a>',
            ])
            ->assertOk();

        $submission = AcademyTaskSubmission::where('academy_task_id', $this->task->id)
            ->where('student_id', $this->student->id)
            ->firstOrFail();

        // 2. Teacher flags fraud (-100 XP -> balance becomes -80 XP)
        $this->actingAs($this->teacher)
            ->postJson("/api/academy/teacher/submissions/{$submission->id}/review", [
                'decision' => 'fraud',
                'feedback' => 'Code copié.',
            ])
            ->assertOk()
            ->assertJsonPath('data.student_xp', -80);

        // 3. Student waits cooldown, resubmits, and teacher validates the resubmission (+50 XP -> balance -30 XP).
        //    Previously, this made the fraud disappear from Live Mode while the -100 XP penalty remained!
        $this->travel(305)->seconds();

        $this->actingAs($this->student)
            ->postJson("/api/academy/student/tasks/{$this->task->id}/submit", [
                'submission_text' => '<a href="https://takwaetablissement.com">Mon propre code</a>',
            ])
            ->assertOk();

        $this->actingAs($this->teacher)
            ->postJson("/api/academy/teacher/submissions/{$submission->id}/review", [
                'decision' => 'validate',
                'feedback' => 'Bien refait.',
            ])
            ->assertOk();

        $this->assertSame(-30, (int) $this->student->fresh()->academy_xp_points);

        // 4. Dedicated Teacher Frauds Center STILL lists the active penalty AND flags the negative XP balance
        $listRes = $this->actingAs($this->teacher)
            ->getJson('/api/academy/teacher/penalties')
            ->assertOk()
            ->assertJsonPath('summary.active_penalties_count', 1)
            ->assertJsonPath('summary.total_xp_deducted', 100)
            ->assertJsonPath('summary.affected_students_count', 1)
            ->assertJsonPath('summary.negative_balance_count', 1)
            ->assertJsonPath('penalties.0.student_id', $this->student->id)
            ->assertJsonPath('penalties.0.penalty_xp', 100)
            ->assertJsonPath('penalties.0.student_xp', -30)
            ->assertJsonPath('negative_balance_students.0.student_id', $this->student->id);

        $penaltyId = (int) $listRes->json('penalties.0.id');

        // 5. Teacher lifts the fraud from the dedicated space -> +100 XP refunded (-30 + 100 = +70 XP)
        $this->actingAs($this->teacher)
            ->deleteJson("/api/academy/teacher/penalties/{$penaltyId}")
            ->assertOk()
            ->assertJsonPath('data.refunded_xp', 100)
            ->assertJsonPath('data.academy_xp_points', 70);

        $this->assertSame(70, (int) $this->student->fresh()->academy_xp_points);

        // Frauds Center is now completely clean
        $this->actingAs($this->teacher)
            ->getJson('/api/academy/teacher/penalties')
            ->assertOk()
            ->assertJsonPath('summary.active_penalties_count', 0)
            ->assertJsonPath('summary.negative_balance_count', 0);

        // 6. Rescue tool: if a student still has a negative balance (e.g. legacy deduction), teacher can reset it cleanly to 0 XP
        $this->student->forceFill(['academy_xp_points' => -45])->save();

        $this->actingAs($this->teacher)
            ->getJson('/api/academy/teacher/penalties')
            ->assertOk()
            ->assertJsonPath('summary.negative_balance_count', 1)
            ->assertJsonPath('negative_balance_students.0.student_xp', -45);

        $this->actingAs($this->teacher)
            ->postJson("/api/academy/teacher/students/{$this->student->id}/reset-negative-xp")
            ->assertOk()
            ->assertJsonPath('data.restored_xp', 45)
            ->assertJsonPath('data.academy_xp_points', 0);

        $this->assertSame(0, (int) $this->student->fresh()->academy_xp_points);
    }
}
