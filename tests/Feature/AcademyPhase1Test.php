<?php

namespace Tests\Feature;

use App\Models\AcademySession;
use App\Models\AcademySessionTask;
use App\Models\AcademyTrack;
use App\Models\AllowedStudent;
use App\Models\Degree;
use App\Models\Group;
use App\Models\InfoSessionEnrollment;
use App\Models\User;
use App\Services\Academy\AcademyAccessService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class AcademyPhase1Test extends TestCase
{
    use RefreshDatabase;

    protected Degree $degree;
    protected Group $groupA;
    protected Group $groupB;
    protected User $teacher;
    protected User $admin;
    protected User $approvedInfoStudent;
    protected User $pendingInfoStudent;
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
            'name'         => 'Tronc Commun — Groupe 1',
            'slug'         => 'tc-g1',
            'max_capacity' => 12,
        ]);

        $this->groupB = Group::create([
            'degree_id'    => $this->degree->id,
            'name'         => 'Tronc Commun — Groupe 2',
            'slug'         => 'tc-g2',
            'max_capacity' => 12,
        ]);

        $this->admin = User::factory()->create(['email' => 'admin.acad@takwa.com']);
        $this->admin->syncRoleEverywhere('admin');

        $this->teacher = User::factory()->create([
            'email'                   => 'prof.acad@takwa.com',
            'has_informatique_access' => true,
        ]);
        $this->teacher->syncRoleEverywhere('teacher');

        // 1. Approved Informatique student (ELIGIBLE)
        $this->approvedInfoStudent = User::factory()->create([
            'firstname'       => 'Amine',
            'lastname'        => 'Idrissi',
            'email'           => 'amine.idrissi@takwa.com',
            'degree_id'       => $this->degree->id,
            'group_id'        => $this->groupA->id,
            'is_approved'     => true,
            'approval_status' => 'approved',
        ]);
        $this->approvedInfoStudent->syncRoleEverywhere('student');
        $this->groupA->students()->attach($this->approvedInfoStudent->id, ['role' => 'student']);

        $wlApproved = AllowedStudent::create([
            'first_name'         => 'Amine',
            'last_name'          => 'Idrissi',
            'full_name'          => 'Amine Idrissi',
            'normalized_name'    => 'amine idrissi',
            'degree_id'          => $this->degree->id,
            'status'             => AllowedStudent::STATUS_APPROVED,
            'claimed_by_user_id' => $this->approvedInfoStudent->id,
        ]);

        InfoSessionEnrollment::create([
            'allowed_student_id' => $wlApproved->id,
            'user_id'            => $this->approvedInfoStudent->id,
            'first_name'         => 'Amine',
            'last_name'          => 'Idrissi',
            'email'              => 'amine.idrissi@takwa.com',
            'phone'              => '0600000001',
            'degree_id'          => $this->degree->id,
            'parent_name'        => 'Parent Idrissi',
            'parent_email'       => 'parent.idrissi@example.com',
            'assigned_group_id'  => $this->groupA->id,
            'status'             => InfoSessionEnrollment::STATUS_APPROVED,
        ]);

        // 2. Pending Informatique student (NOT eligible yet)
        $this->pendingInfoStudent = User::factory()->create([
            'firstname'       => 'Nadia',
            'lastname'        => 'Tazi',
            'email'           => 'nadia.tazi@takwa.com',
            'degree_id'       => $this->degree->id,
            'is_approved'     => false,
            'approval_status' => 'pending',
        ]);
        $this->pendingInfoStudent->syncRoleEverywhere('student');

        $wlPending = AllowedStudent::create([
            'first_name'         => 'Nadia',
            'last_name'          => 'Tazi',
            'full_name'          => 'Nadia Tazi',
            'normalized_name'    => 'nadia tazi',
            'degree_id'          => $this->degree->id,
            'status'             => AllowedStudent::STATUS_PENDING,
            'claimed_by_user_id' => $this->pendingInfoStudent->id,
        ]);

        InfoSessionEnrollment::create([
            'allowed_student_id' => $wlPending->id,
            'user_id'            => $this->pendingInfoStudent->id,
            'first_name'         => 'Nadia',
            'last_name'          => 'Tazi',
            'email'              => 'nadia.tazi@takwa.com',
            'phone'              => '0600000002',
            'degree_id'          => $this->degree->id,
            'parent_name'        => 'Parent Tazi',
            'parent_email'       => 'parent.tazi@example.com',
            'status'             => InfoSessionEnrollment::STATUS_PENDING,
        ]);

        // 3. Regular school student NOT enrolled in Informatique (NOT eligible)
        $this->regularStudent = User::factory()->create([
            'firstname'       => 'Sami',
            'lastname'        => 'Berrada',
            'email'           => 'sami.berrada@takwa.com',
            'degree_id'       => $this->degree->id,
            'group_id'        => $this->groupA->id,
            'is_approved'     => true,
            'approval_status' => 'approved',
        ]);
        $this->regularStudent->syncRoleEverywhere('student');
        $this->groupA->students()->attach($this->regularStudent->id, ['role' => 'student']);
    }

    public function test_rbac_blocks_students_from_teacher_academy_routes(): void
    {
        $this->actingAs($this->approvedInfoStudent)
            ->getJson('/api/academy/teacher/context')
            ->assertStatus(403);

        $this->actingAs($this->teacher)
            ->getJson('/api/academy/teacher/context')
            ->assertOk()
            ->assertJsonPath('total_eligible_students', 1);

        $this->actingAs($this->admin)
            ->getJson('/api/academy/teacher/context')
            ->assertOk()
            ->assertJsonPath('total_eligible_students', 1);
    }

    public function test_teacher_can_create_track_session_and_unlimited_tiered_tasks(): void
    {
        $trackRes = $this->actingAs($this->teacher)
            ->postJson('/api/academy/teacher/tracks', [
                'title'    => 'Python vers Web',
                'language' => 'python',
            ])
            ->assertStatus(201);

        $trackId = $trackRes->json('data.id');

        $sessionRes = $this->actingAs($this->teacher)
            ->postJson("/api/academy/teacher/tracks/{$trackId}/sessions", [
                'title'        => 'Séance 1 — Variables & Logique',
                'order_index'  => 1,
                'logic_riddle' => [
                    'title'            => 'Les 3 interrupteurs',
                    'prompt'           => 'Comment identifier quelle ampoule correspond à chaque interrupteur ?',
                    'accepted_answers' => ['chaleur', 'temperature'],
                    'xp_reward'        => 25,
                ],
                'teacher_guide' => [
                    'duration_minutes'  => 15,
                    'markdown'          => 'Plan de cours privé 15 min',
                    'live_code_example' => 'nom = input("Ton prénom ? ")',
                ],
                'student_memo' => '## Mémo Python\n- `print()` affiche du texte.',
            ])
            ->assertStatus(201);

        $sessionId = $sessionRes->json('data.id');

        // Add Essentiel, Avance, and multiple unlimited Boss tasks
        foreach ([
            ['title' => 'Tâche Essentielle 1', 'tier' => 'essentiel', 'xp_reward' => 20],
            ['title' => 'Tâche Avancée 1',    'tier' => 'avance',    'xp_reward' => 40],
            ['title' => 'Défi Boss 1',        'tier' => 'boss',      'xp_reward' => 80],
            ['title' => 'Défi Boss 2',        'tier' => 'boss',      'xp_reward' => 100],
        ] as $t) {
            $this->actingAs($this->teacher)
                ->postJson("/api/academy/teacher/sessions/{$sessionId}/tasks", [
                    'title'       => $t['title'],
                    'description' => 'Consigne détaillée de la quête.',
                    'tier'        => $t['tier'],
                    'xp_reward'   => $t['xp_reward'],
                ])
                ->assertStatus(201);
        }

        $this->assertDatabaseCount('academy_session_tasks', 4);
        $this->assertSame(2, AcademySessionTask::where('academy_session_id', $sessionId)->where('tier', 'boss')->count());
    }

    public function test_access_strictly_limited_to_approved_informatique_students_and_respects_priority_hierarchy(): void
    {
        $track = AcademyTrack::create([
            'title'      => 'HTML/CSS',
            'slug'       => 'html-css',
            'language'   => 'html_css',
            'created_by' => $this->teacher->id,
        ]);

        $session = AcademySession::create([
            'track_id'    => $track->id,
            'title'       => 'Séance 1 — Structure HTML',
            'slug'        => 'seance-1',
            'order_index' => 1,
        ]);

        /** @var AcademyAccessService $access */
        $access = app(AcademyAccessService::class);

        // Matrix must list ONLY the 1 approved Informatique student (excluding regularStudent & pendingInfoStudent)
        $matrixRes = $this->actingAs($this->teacher)
            ->getJson("/api/academy/teacher/tracks/{$track->id}/matrix?degree_id={$this->degree->id}&group_id={$this->groupA->id}")
            ->assertOk();

        $this->assertCount(1, $matrixRes->json('students'));
        $this->assertSame($this->approvedInfoStudent->id, $matrixRes->json('students.0.id'));

        // Default: locked for everyone
        $this->assertFalse($access->resolveSessionAccessForStudent($this->approvedInfoStudent, $session->id)['unlocked']);
        $this->assertSame('not_enrolled_informatique', $access->resolveSessionAccessForStudent($this->regularStudent, $session->id)['reason']);
        $this->assertSame('not_enrolled_informatique', $access->resolveSessionAccessForStudent($this->pendingInfoStudent, $session->id)['reason']);

        // Unlock for Group A -> approvedInfoStudent becomes unlocked; regularStudent STILL blocked!
        $this->actingAs($this->teacher)
            ->putJson("/api/academy/teacher/sessions/{$session->id}/access", [
                'scope_type' => 'group',
                'target_id'  => $this->groupA->id,
                'status'     => 'unlocked',
            ])
            ->assertOk();

        $resApproved = $access->resolveSessionAccessForStudent($this->approvedInfoStudent, $session->id);
        $this->assertTrue($resApproved['unlocked']);
        $this->assertSame('group_rule', $resApproved['reason']);

        $resRegular = $access->resolveSessionAccessForStudent($this->regularStudent, $session->id);
        $this->assertFalse($resRegular['unlocked']);
        $this->assertSame('not_enrolled_informatique', $resRegular['reason']);

        // Cannot set individual override for a non-Informatique student (422)
        $this->actingAs($this->teacher)
            ->putJson("/api/academy/teacher/students/{$this->regularStudent->id}/session-access", [
                'session_id' => $session->id,
                'status'     => 'unlocked',
            ])
            ->assertStatus(422);

        // Individual LOCK override beats Group UNLOCK
        $this->actingAs($this->teacher)
            ->putJson("/api/academy/teacher/students/{$this->approvedInfoStudent->id}/session-access", [
                'session_id' => $session->id,
                'status'     => 'locked',
            ])
            ->assertOk()
            ->assertJsonPath('resolved.unlocked', false)
            ->assertJsonPath('resolved.reason', 'student_override');

        // Reset override to 'inherit' -> inherits Group UNLOCK again
        $this->actingAs($this->teacher)
            ->putJson("/api/academy/teacher/students/{$this->approvedInfoStudent->id}/session-access", [
                'session_id' => $session->id,
                'status'     => 'inherit',
            ])
            ->assertOk()
            ->assertJsonPath('resolved.unlocked', true)
            ->assertJsonPath('resolved.reason', 'group_rule');

        // Global student restriction beats EVERYTHING (even individual unlock!)
        $this->actingAs($this->teacher)
            ->putJson("/api/academy/teacher/students/{$this->approvedInfoStudent->id}/session-access", [
                'session_id' => $session->id,
                'status'     => 'unlocked',
            ])
            ->assertOk();

        $this->actingAs($this->teacher)
            ->patchJson("/api/academy/teacher/students/{$this->approvedInfoStudent->id}/restriction", [
                'restricted' => true,
            ])
            ->assertOk()
            ->assertJsonPath('data.academy_restricted', true);

        $this->approvedInfoStudent->refresh();
        $restrictedCheck = $access->resolveSessionAccessForStudent($this->approvedInfoStudent, $session->id);
        $this->assertFalse($restrictedCheck['unlocked']);
        $this->assertSame('student_restricted', $restrictedCheck['reason']);
    }

    public function test_academy_import_command_imports_both_tracks_idempotently(): void
    {
        // Default path imports the entire database/data/academy directory (HTML/CSS + Python)
        $this->artisan('academy:import')->assertExitCode(0);

        $this->assertDatabaseCount('academy_tracks', 2);
        $this->assertDatabaseCount('academy_sessions', 22); // 9 HTML/CSS + 13 Python
        $this->assertDatabaseCount('academy_session_tasks', 88); // 36 + 52

        $webTrack = AcademyTrack::where('slug', 'web-html-css')->firstOrFail();
        $w1 = $webTrack->sessions()->where('order_index', 1)->firstOrFail();
        $this->assertSame('042', $w1->logic_riddle['accepted_answers'][0]);
        $this->assertCount(3, $w1->teacher_guide['steps']);

        $pyTrack = AcademyTrack::where('slug', 'python-vers-web')->firstOrFail();
        $this->assertSame(13, $pyTrack->sessions()->count());
        $p13 = $pyTrack->sessions()->where('order_index', 13)->firstOrFail();
        $this->assertSame(350, $p13->tasks()->where('tier', 'boss')->value('xp_reward'));

        // Running import a second time must be 100% idempotent (zero duplicates)
        $this->artisan('academy:import')->assertExitCode(0);

        $this->assertDatabaseCount('academy_tracks', 2);
        $this->assertDatabaseCount('academy_sessions', 22);
        $this->assertDatabaseCount('academy_session_tasks', 88);
    }
}
