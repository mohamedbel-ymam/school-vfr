<?php

namespace Tests\Feature;

use App\Models\AcademyHelpResource;
use App\Models\AcademySession;
use App\Models\AcademySessionTask;
use App\Models\AcademyTrack;
use App\Models\AllowedStudent;
use App\Models\Degree;
use App\Models\Group;
use App\Models\InfoSessionEnrollment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class AcademyHelpPhase1Test extends TestCase
{
    use RefreshDatabase;

    protected Degree $degree;
    protected Group $groupA;
    protected User $teacher;
    protected User $student;
    protected User $regularStudent;
    protected AcademySession $session;
    protected AcademySessionTask $task;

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
            'slug'         => 'tc-help-g1',
            'max_capacity' => 12,
        ]);

        $this->teacher = User::factory()->create([
            'email'                   => 'prof.help@takwa.com',
            'has_informatique_access' => true,
        ]);
        $this->teacher->syncRoleEverywhere('teacher');

        // Approved Informatique student starting with 30 XP
        $this->student = User::factory()->create([
            'firstname'         => 'Aya',
            'lastname'          => 'Berrada',
            'email'             => 'aya.berrada@takwa.com',
            'degree_id'         => $this->degree->id,
            'group_id'          => $this->groupA->id,
            'is_approved'       => true,
            'approval_status'   => 'approved',
            'academy_xp_points' => 30,
        ]);
        $this->student->syncRoleEverywhere('student');
        $this->groupA->students()->attach($this->student->id, ['role' => 'student']);

        $wl = AllowedStudent::create([
            'first_name'         => 'Aya',
            'last_name'          => 'Berrada',
            'full_name'          => 'Aya Berrada',
            'normalized_name'    => 'aya berrada',
            'degree_id'          => $this->degree->id,
            'status'             => AllowedStudent::STATUS_APPROVED,
            'claimed_by_user_id' => $this->student->id,
        ]);

        InfoSessionEnrollment::create([
            'allowed_student_id' => $wl->id,
            'user_id'            => $this->student->id,
            'first_name'         => 'Aya',
            'last_name'          => 'Berrada',
            'email'              => 'aya.berrada@takwa.com',
            'phone'              => '0611223344',
            'degree_id'          => $this->degree->id,
            'parent_name'        => 'Parent Berrada',
            'parent_email'       => 'parent.berrada@example.com',
            'assigned_group_id'  => $this->groupA->id,
            'status'             => InfoSessionEnrollment::STATUS_APPROVED,
        ]);

        // Non-Informatique student
        $this->regularStudent = User::factory()->create([
            'email'             => 'regular.help@takwa.com',
            'degree_id'         => $this->degree->id,
            'group_id'          => $this->groupA->id,
            'is_approved'       => true,
            'academy_xp_points' => 100,
        ]);
        $this->regularStudent->syncRoleEverywhere('student');

        $track = AcademyTrack::create([
            'title'      => 'Python Test',
            'slug'       => 'python-help-test',
            'language'   => 'python',
            'created_by' => $this->teacher->id,
        ]);

        $this->session = AcademySession::create([
            'track_id'    => $track->id,
            'title'       => 'P3 : Conditions',
            'slug'        => 'p3-conditions',
            'order_index' => 1,
        ]);

        $this->task = AcademySessionTask::create([
            'academy_session_id' => $this->session->id,
            'title'              => 'Facture Photocopie',
            'description'        => 'Calculer le prix par tranches.',
            'tier'               => AcademySessionTask::TIER_BOSS,
            'xp_reward'          => 200,
            'order_index'        => 1,
        ]);

        // Unlock session for Group A
        $this->actingAs($this->teacher)
            ->putJson("/api/academy/teacher/sessions/{$this->session->id}/access", [
                'scope_type' => 'group',
                'target_id'  => $this->groupA->id,
                'status'     => 'unlocked',
            ])
            ->assertOk();
    }

    public function test_teacher_crud_for_debug_guides_and_task_hints(): void
    {
        // Students cannot access teacher CRUD
        $this->actingAs($this->student)
            ->postJson('/api/academy/teacher/help-resources', [
                'academy_session_id' => $this->session->id,
                'type'               => 'debug_guide',
                'title'              => 'Hack',
                'content'            => 'No',
                'xp_cost'            => 0,
            ])
            ->assertStatus(403);

        // Teacher creates a debug_guide on session
        $guideRes = $this->actingAs($this->teacher)
            ->postJson('/api/academy/teacher/help-resources', [
                'academy_session_id' => $this->session->id,
                'type'               => 'debug_guide',
                'title'              => 'Comprendre IndentationError',
                'content'            => "### Indentation\nUtilise toujours 4 espaces après `:`.",
                'xp_cost'            => 10,
            ])
            ->assertStatus(201)
            ->assertJsonPath('data.type', 'debug_guide')
            ->assertJsonPath('data.xp_cost', 10);

        $guideId = $guideRes->json('data.id');

        // Teacher creates a task_hint on task (auto-links academy_session_id)
        $hintRes = $this->actingAs($this->teacher)
            ->postJson('/api/academy/teacher/help-resources', [
                'academy_session_task_id' => $this->task->id,
                'type'                    => 'task_hint',
                'level'                   => 1,
                'title'                   => 'Indice 1 : Découper les tranches',
                'content'                 => 'Sépare en 3 cas : `<= 10`, `<= 30`, et `> 30`.',
                'xp_cost'                 => 15,
            ])
            ->assertStatus(201)
            ->assertJsonPath('data.academy_session_id', $this->session->id)
            ->assertJsonPath('data.level', 1);

        $hintId = $hintRes->json('data.id');

        // Teacher lists session help resources (sees full content)
        $this->actingAs($this->teacher)
            ->getJson("/api/academy/teacher/sessions/{$this->session->id}/help-resources")
            ->assertOk()
            ->assertJsonCount(1, 'debug_guides')
            ->assertJsonCount(1, 'task_hints');

        // Teacher updates & deletes
        $this->actingAs($this->teacher)
            ->putJson("/api/academy/teacher/help-resources/{$guideId}", [
                'xp_cost' => 12,
                'title'   => 'Comprendre IndentationError en Python',
            ])
            ->assertOk()
            ->assertJsonPath('data.xp_cost', 12);

        $this->actingAs($this->teacher)
            ->deleteJson("/api/academy/teacher/help-resources/{$hintId}")
            ->assertOk();

        $this->assertDatabaseMissing('academy_help_resources', ['id' => $hintId]);
    }

    public function test_anti_cheat_f12_hides_content_until_unlocked_and_unlock_is_atomic_and_idempotent(): void
    {
        $guide = AcademyHelpResource::create([
            'academy_session_id' => $this->session->id,
            'type'               => AcademyHelpResource::TYPE_DEBUG_GUIDE,
            'level'              => 1,
            'title'              => 'Corriger SyntaxError sur :',
            'content'            => 'Vérifie la présence des deux-points `:` après `if`, `elif` et `else`.',
            'xp_cost'            => 10,
            'order_index'        => 1,
        ]);

        // 0. By default, Debug Center is CLOSED until teacher opens it for the group/student
        $this->actingAs($this->student)
            ->getJson("/api/academy/student/sessions/{$this->session->id}")
            ->assertOk()
            ->assertJsonPath('session.has_debug_guides', true)
            ->assertJsonPath('session.debug_center_open', false)
            ->assertJsonCount(0, 'session.debug_guides');

        $this->actingAs($this->student)
            ->postJson("/api/academy/help/{$guide->id}/unlock")
            ->assertStatus(403)
            ->assertJsonPath('message', 'Aide non ouverte par le professeur')
            ->assertJsonPath('code', 'help_access_closed');

        // Teacher opens Debug Center for Group A in 1 click
        $this->actingAs($this->teacher)
            ->postJson('/api/academy/help-access/toggle', [
                'scope_type'         => 'group',
                'target_id'          => $this->groupA->id,
                'academy_session_id' => $this->session->id,
                'is_open'            => true,
            ])
            ->assertOk()
            ->assertJsonPath('data.is_open', true);

        // Live cockpit reflects open Debug Center for Group A
        $this->actingAs($this->teacher)
            ->getJson("/api/academy/teacher/sessions/{$this->session->id}/live?group_id={$this->groupA->id}")
            ->assertOk()
            ->assertJsonPath('help_access.debug_center_open', true)
            ->assertJsonPath('help_access.debug_guides_count', 1);

        // 1. Before unlock (Debug Center now open): F12 anti-cheat -> `is_unlocked: false` AND `content: null`
        $this->actingAs($this->student)
            ->getJson("/api/academy/student/sessions/{$this->session->id}")
            ->assertOk()
            ->assertJsonPath('session.debug_center_open', true)
            ->assertJsonPath('session.debug_guides.0.id', $guide->id)
            ->assertJsonPath('session.debug_guides.0.title', 'Corriger SyntaxError sur :')
            ->assertJsonPath('session.debug_guides.0.xp_cost', 10)
            ->assertJsonPath('session.debug_guides.0.is_unlocked', false)
            ->assertJsonPath('session.debug_guides.0.content', null);

        // Non-Informatique student is strictly blocked (403)
        $this->actingAs($this->regularStudent)
            ->postJson("/api/academy/help/{$guide->id}/unlock")
            ->assertStatus(403);

        // 2. Unlock deducts 10 XP (30 -> 20) and reveals full content
        $this->actingAs($this->student)
            ->postJson("/api/academy/help/{$guide->id}/unlock")
            ->assertOk()
            ->assertJsonPath('data.already_unlocked', false)
            ->assertJsonPath('data.xp_spent', 10)
            ->assertJsonPath('data.academy_xp_points', 20)
            ->assertJsonPath('data.resource.is_unlocked', true)
            ->assertJsonPath('data.resource.content', $guide->content);

        $this->assertSame(20, (int) $this->student->fresh()->academy_xp_points);
        $this->assertDatabaseCount('academy_student_help_unlocks', 1);

        // 3. Re-unlocking same resource is idempotent (0 XP deducted, content returned)
        $this->actingAs($this->student)
            ->postJson("/api/academy/help/{$guide->id}/unlock")
            ->assertOk()
            ->assertJsonPath('data.already_unlocked', true)
            ->assertJsonPath('data.xp_spent', 0)
            ->assertJsonPath('data.academy_xp_points', 20)
            ->assertJsonPath('data.resource.content', $guide->content);

        $this->assertSame(20, (int) $this->student->fresh()->academy_xp_points);

        // 4. Subsequent GET session now includes content for this student
        $this->actingAs($this->student)
            ->getJson("/api/academy/student/sessions/{$this->session->id}")
            ->assertOk()
            ->assertJsonPath('session.debug_guides.0.is_unlocked', true)
            ->assertJsonPath('session.debug_guides.0.content', $guide->content);

        // 5. Teacher closes Debug Center again -> hidden from student and unlock blocked with 403
        $this->actingAs($this->teacher)
            ->postJson('/api/academy/help-access/toggle', [
                'scope_type'         => 'group',
                'target_id'          => $this->groupA->id,
                'academy_session_id' => $this->session->id,
                'is_open'            => false,
            ])
            ->assertOk()
            ->assertJsonPath('data.is_open', false);

        $this->actingAs($this->student)
            ->getJson("/api/academy/student/sessions/{$this->session->id}")
            ->assertOk()
            ->assertJsonPath('session.debug_center_open', false)
            ->assertJsonCount(0, 'session.debug_guides');
    }

    public function test_progressive_hint_levels_insufficient_xp_and_teacher_queue_hints_used_count(): void
    {
        $hint1 = AcademyHelpResource::create([
            'academy_session_id'      => $this->session->id,
            'academy_session_task_id' => $this->task->id,
            'type'                    => AcademyHelpResource::TYPE_TASK_HINT,
            'level'                   => 1,
            'title'                   => 'Indice 1 : Identifier les 3 tranches',
            'content'                 => 'Tranche 1: 1..10, Tranche 2: 11..30, Tranche 3: >30.',
            'xp_cost'                 => 15,
            'order_index'             => 1,
        ]);

        $hint2 = AcademyHelpResource::create([
            'academy_session_id'      => $this->session->id,
            'academy_session_task_id' => $this->task->id,
            'type'                    => AcademyHelpResource::TYPE_TASK_HINT,
            'level'                   => 2,
            'title'                   => 'Indice 2 : Formule de la 2e tranche',
            'content'                 => 'Pour n entre 11 et 30 : 10 * 0.25 + (n - 10) * 0.20.',
            'xp_cost'                 => 20,
            'order_index'             => 2,
        ]);

        // 0. By default, task hints are CLOSED -> hidden in student API and 403 on unlock
        $this->actingAs($this->student)
            ->getJson("/api/academy/student/sessions/{$this->session->id}")
            ->assertOk()
            ->assertJsonPath('session.tasks.0.has_hints', true)
            ->assertJsonPath('session.tasks.0.hints_open', false)
            ->assertJsonCount(0, 'session.tasks.0.hints');

        $this->actingAs($this->student)
            ->postJson("/api/academy/help/{$hint1->id}/unlock")
            ->assertStatus(403)
            ->assertJsonPath('message', 'Aide non ouverte par le professeur');

        // Teacher opens hints ONLY for this specific task on Group A
        $this->actingAs($this->teacher)
            ->postJson('/api/academy/help-access/toggle', [
                'scope_type'              => 'group',
                'target_id'               => $this->groupA->id,
                'academy_session_task_id' => $this->task->id,
                'is_open'                 => true,
            ])
            ->assertOk()
            ->assertJsonPath('data.is_open', true);

        // 1. Trying to skip directly to level 2 before unlocking level 1 -> 422
        $this->actingAs($this->student)
            ->postJson("/api/academy/help/{$hint2->id}/unlock")
            ->assertStatus(422)
            ->assertJsonValidationErrors(['level']);

        // 2. Unlock level 1 (30 -> 15 XP) succeeds
        $this->actingAs($this->student)
            ->postJson("/api/academy/help/{$hint1->id}/unlock")
            ->assertOk()
            ->assertJsonPath('data.academy_xp_points', 15)
            ->assertJsonPath('data.resource.content', $hint1->content);

        // 3. Trying to unlock level 2 (costs 20 XP, student only has 15 XP) -> 422 "XP insuffisants"
        $this->actingAs($this->student)
            ->postJson("/api/academy/help/{$hint2->id}/unlock")
            ->assertStatus(422)
            ->assertJsonPath('errors.xp.0', 'XP insuffisants');

        $this->assertSame(15, (int) $this->student->fresh()->academy_xp_points);

        // 4. Student submits the task -> teacher validation queue shows `hints_used_count: 1` and `task_hints_open`
        $this->actingAs($this->student)
            ->postJson("/api/academy/student/tasks/{$this->task->id}/submit", [
                'submission_text' => 'n = int(input()) ...',
            ])
            ->assertOk();

        $this->actingAs($this->teacher)
            ->getJson("/api/academy/teacher/sessions/{$this->session->id}/live?group_id={$this->groupA->id}")
            ->assertOk()
            ->assertJsonPath("help_access.task_hints_open.{$this->task->id}", true)
            ->assertJsonPath('queue.pending_count', 1)
            ->assertJsonPath('queue.pending.0.hints_used_count', 1);
    }
}
