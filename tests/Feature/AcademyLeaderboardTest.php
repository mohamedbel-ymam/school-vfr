<?php

namespace Tests\Feature;

use App\Models\AcademyRiddleAttempt;
use App\Models\AcademySession;
use App\Models\AcademySessionTask;
use App\Models\AcademyTaskSubmission;
use App\Models\AcademyTrack;
use App\Models\AcademyXpPenalty;
use App\Models\Degree;
use App\Models\Group;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class AcademyLeaderboardTest extends TestCase
{
    use RefreshDatabase;

    protected Degree $degreeTC;
    protected Degree $degreeBac1;
    protected Group $groupTC1;
    protected Group $groupTC2;
    protected Group $groupBac1;
    protected User $admin;
    protected User $infoTeacher;
    protected User $mathTeacher;
    protected User $s1;
    protected User $s2;
    protected User $s3;
    protected User $sNonInfo;

    protected function setUp(): void
    {
        parent::setUp();

        foreach (['admin', 'superadmin', 'teacher', 'student', 'parent'] as $r) {
            Role::firstOrCreate(['name' => $r, 'guard_name' => 'web']);
        }

        $this->degreeTC   = Degree::firstOrCreate(['slug' => 'tc-lb'], ['name' => 'Tronc Commun']);
        $this->degreeBac1 = Degree::firstOrCreate(['slug' => 'bac1-lb'], ['name' => '1ère Année Bac']);

        $this->groupTC1 = Group::create([
            'degree_id' => $this->degreeTC->id, 'name' => 'TC — Groupe 1', 'slug' => 'tc-lb-g1', 'max_capacity' => 12,
        ]);
        $this->groupTC2 = Group::create([
            'degree_id' => $this->degreeTC->id, 'name' => 'TC — Groupe 2', 'slug' => 'tc-lb-g2', 'max_capacity' => 12,
        ]);
        $this->groupBac1 = Group::create([
            'degree_id' => $this->degreeBac1->id, 'name' => '1BAC — Groupe 1', 'slug' => 'bac1-lb-g1', 'max_capacity' => 12,
        ]);

        $this->admin = User::factory()->create(['email' => 'admin.lb@takwa.com']);
        $this->admin->syncRoleEverywhere('admin');

        $this->infoTeacher = User::factory()->create([
            'email' => 'prof.info.lb@takwa.com',
            'has_informatique_access' => true,
        ]);
        $this->infoTeacher->syncRoleEverywhere('teacher');

        $this->mathTeacher = User::factory()->create([
            'email' => 'prof.math.lb@takwa.com',
            'has_informatique_access' => false,
        ]);
        $this->mathTeacher->syncRoleEverywhere('teacher');

        // Student 1: 1BAC G1 -> 250 XP (#1 overall)
        $this->s1 = User::factory()->create([
            'firstname' => 'Salma', 'lastname' => 'Idrissi', 'email' => 'salma.lb@takwa.com',
            'degree_id' => $this->degreeBac1->id, 'group_id' => $this->groupBac1->id,
            'is_approved' => true, 'has_informatique_access' => true,
        ]);
        $this->s1->forceFill(['academy_xp_points' => 250])->save();
        $this->s1->syncRoleEverywhere('student');
        $this->groupBac1->students()->attach($this->s1->id, ['role' => 'student']);

        // Student 2: TC G1 -> 180 XP (#2 overall)
        $this->s2 = User::factory()->create([
            'firstname' => 'Adam', 'lastname' => 'Tazi', 'email' => 'adam.lb@takwa.com',
            'degree_id' => $this->degreeTC->id, 'group_id' => $this->groupTC1->id,
            'is_approved' => true, 'has_informatique_access' => true,
        ]);
        $this->s2->forceFill(['academy_xp_points' => 180])->save();
        $this->s2->syncRoleEverywhere('student');
        $this->groupTC1->students()->attach($this->s2->id, ['role' => 'student']);

        // Student 3: TC G2 -> -50 XP (#3 overall, sanctioned for fraud)
        $this->s3 = User::factory()->create([
            'firstname' => 'Karim', 'lastname' => 'Bennani', 'email' => 'karim.lb@takwa.com',
            'degree_id' => $this->degreeTC->id, 'group_id' => $this->groupTC2->id,
            'is_approved' => true, 'has_informatique_access' => true,
        ]);
        $this->s3->forceFill(['academy_xp_points' => -50])->save();
        $this->s3->syncRoleEverywhere('student');
        $this->groupTC2->students()->attach($this->s3->id, ['role' => 'student']);

        // Non-Informatique student with 999 XP -> MUST BE EXCLUDED
        $this->sNonInfo = User::factory()->create([
            'firstname' => 'Hors', 'lastname' => 'Info', 'email' => 'noninfo.lb@takwa.com',
            'degree_id' => $this->degreeTC->id, 'group_id' => $this->groupTC1->id,
            'is_approved' => true, 'has_informatique_access' => false,
        ]);
        $this->sNonInfo->forceFill(['academy_xp_points' => 999])->save();
        $this->sNonInfo->syncRoleEverywhere('student');

        // Seed validated quest + solved riddle + fraud penalty
        $track = AcademyTrack::create([
            'title' => 'Python', 'slug' => 'py-lb', 'language' => 'python', 'created_by' => $this->infoTeacher->id,
        ]);
        $session = AcademySession::create([
            'track_id' => $track->id, 'title' => 'P1', 'slug' => 'p1-lb', 'order_index' => 1,
        ]);
        $task = AcademySessionTask::create([
            'academy_session_id' => $session->id, 'title' => 'T1', 'description' => 'Desc',
            'tier' => AcademySessionTask::TIER_ESSENTIEL, 'xp_reward' => 50, 'order_index' => 1,
        ]);

        AcademyTaskSubmission::create([
            'academy_task_id' => $task->id, 'student_id' => $this->s1->id,
            'status' => AcademyTaskSubmission::STATUS_VALIDATED, 'xp_awarded' => 50,
        ]);
        AcademyRiddleAttempt::create([
            'academy_session_id' => $session->id, 'student_id' => $this->s2->id,
            'answer_text' => '42', 'is_correct' => true, 'xp_awarded' => 30, 'solved_at' => now(),
        ]);
        AcademyXpPenalty::create([
            'student_id' => $this->s3->id, 'teacher_id' => $this->infoTeacher->id,
            'base_xp' => 25, 'penalty_xp' => 50, 'reason' => 'Copier-coller',
        ]);
    }

    public function test_leaderboard_computes_accurate_group_class_and_global_rankings(): void
    {
        $res = $this->actingAs($this->infoTeacher)
            ->getJson('/api/academy/teacher/leaderboard')
            ->assertOk();

        // Excludes non-info student (only 3 eligible students)
        $res->assertJsonPath('summary.total_students', 3)
            ->assertJsonPath('summary.total_groups', 3)
            ->assertJsonPath('summary.total_degrees', 2)
            ->assertJsonPath('summary.total_xp', 380) // 250 + 180 - 50
            ->assertJsonPath('summary.total_validated_quests', 1)
            ->assertJsonPath('summary.total_solved_riddles', 1)
            ->assertJsonPath('summary.total_frauds', 1)
            ->assertJsonPath('summary.top_student.id', $this->s1->id);

        // Global student ordering: s1 (250) > s2 (180) > s3 (-50)
        $res->assertJsonPath('students.0.id', $this->s1->id)
            ->assertJsonPath('students.0.rank', 1)
            ->assertJsonPath('students.0.validated_quests', 1)
            ->assertJsonPath('students.1.id', $this->s2->id)
            ->assertJsonPath('students.1.rank', 2)
            ->assertJsonPath('students.1.solved_riddles', 1)
            ->assertJsonPath('students.2.id', $this->s3->id)
            ->assertJsonPath('students.2.rank', 3)
            ->assertJsonPath('students.2.is_negative', true)
            ->assertJsonPath('students.2.fraud_count', 1);

        // Groups ranking: 1BAC G1 (250) > TC G1 (180) > TC G2 (-50)
        $res->assertJsonPath('groups_ranking.0.id', $this->groupBac1->id)
            ->assertJsonPath('groups_ranking.0.total_xp', 250)
            ->assertJsonPath('groups_ranking.1.id', $this->groupTC1->id)
            ->assertJsonPath('groups_ranking.1.total_xp', 180)
            ->assertJsonPath('groups_ranking.2.id', $this->groupTC2->id)
            ->assertJsonPath('groups_ranking.2.total_xp', -50);

        // Classes/Degrees ranking: 1ère Année Bac (250) > Tronc Commun (180 - 50 = 130)
        $res->assertJsonPath('degrees_ranking.0.id', $this->degreeBac1->id)
            ->assertJsonPath('degrees_ranking.0.total_xp', 250)
            ->assertJsonPath('degrees_ranking.1.id', $this->degreeTC->id)
            ->assertJsonPath('degrees_ranking.1.total_xp', 130)
            ->assertJsonPath('degrees_ranking.1.groups_count', 2);

        // Filter by degree_id=TC preserves global_rank while computing local rank 1 & 2
        $filtered = $this->actingAs($this->admin)
            ->getJson("/api/academy/teacher/leaderboard?degree_id={$this->degreeTC->id}")
            ->assertOk();

        $filtered->assertJsonCount(2, 'students')
            ->assertJsonPath('students.0.id', $this->s2->id)
            ->assertJsonPath('students.0.rank', 1)
            ->assertJsonPath('students.0.global_rank', 2)
            ->assertJsonPath('students.1.id', $this->s3->id)
            ->assertJsonPath('students.1.rank', 2)
            ->assertJsonPath('students.1.global_rank', 3);
    }

    public function test_leaderboard_enforces_strict_informatique_teacher_and_admin_rbac(): void
    {
        $this->actingAs($this->admin)
            ->getJson('/api/academy/teacher/leaderboard')
            ->assertOk();

        $this->actingAs($this->mathTeacher)
            ->getJson('/api/academy/teacher/leaderboard')
            ->assertForbidden();

        $this->actingAs($this->s1)
            ->getJson('/api/academy/teacher/leaderboard')
            ->assertForbidden();
    }
}
