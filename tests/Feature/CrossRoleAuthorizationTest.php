<?php

namespace Tests\Feature;

use App\Models\Degree;
use App\Models\LabAssignment;
use App\Models\LabExperiment;
use App\Models\Subject;
use App\Models\Timetable;
use App\Models\User;
use Database\Seeders\LabExperimentSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class CrossRoleAuthorizationTest extends TestCase
{
    use RefreshDatabase;

    private Degree $classA;
    private Degree $classB;
    private Subject $physics;
    private Subject $math;
    private User $admin;
    private User $teacherA;
    private User $teacherB;
    private User $studentA;
    private User $studentB;
    private User $parentA;
    private User $parentB;

    protected function setUp(): void
    {
        parent::setUp();

        foreach (['superadmin', 'admin', 'teacher', 'student', 'parent', 'boursier'] as $role) {
            Role::findOrCreate($role);
        }

        $this->classA  = Degree::create(['name' => '1BAC SM A', 'slug' => '1bac-sm-a']);
        $this->classB  = Degree::create(['name' => '2BAC PC B', 'slug' => '2bac-pc-b']);
        $this->physics = Subject::create(['name' => 'Physique', 'code' => 'PHY']);
        $this->math    = Subject::create(['name' => 'Mathématiques', 'code' => 'MAT']);

        $this->admin = User::factory()->create(['role' => 'admin']);
        $this->admin->assignRole('admin');

        $this->teacherA = User::factory()->create(['role' => 'teacher', 'subject_id' => $this->physics->id]);
        $this->teacherA->assignRole('teacher');

        $this->teacherB = User::factory()->create(['role' => 'teacher', 'subject_id' => $this->math->id]);
        $this->teacherB->assignRole('teacher');

        // Teacher A teaches ONLY classA (Physics); Teacher B teaches ONLY classB (Math)
        Timetable::create([
            'degree_id'   => $this->classA->id,
            'subject_id'  => $this->physics->id,
            'teacher_id'  => $this->teacherA->id,
            'day_of_week' => 1,
            'start_time'  => '08:00:00',
            'end_time'    => '10:00:00',
        ]);
        Timetable::create([
            'degree_id'   => $this->classB->id,
            'subject_id'  => $this->math->id,
            'teacher_id'  => $this->teacherB->id,
            'day_of_week' => 2,
            'start_time'  => '10:00:00',
            'end_time'    => '12:00:00',
        ]);

        $this->parentA = User::factory()->create(['role' => 'parent']);
        $this->parentA->assignRole('parent');

        $this->parentB = User::factory()->create(['role' => 'parent']);
        $this->parentB->assignRole('parent');

        $this->studentA = User::factory()->create([
            'role'              => 'student',
            'degree_id'         => $this->classA->id,
            'student_parent_id' => $this->parentA->id,
        ]);
        $this->studentA->assignRole('student');

        $this->studentB = User::factory()->create([
            'role'              => 'student',
            'degree_id'         => $this->classB->id,
            'student_parent_id' => $this->parentB->id,
        ]);
        $this->studentB->assignRole('student');
    }

    public function test_unauthenticated_requests_are_rejected_with_401_across_all_role_namespaces(): void
    {
        $endpoints = [
            '/api/me',
            '/api/admin/dashboard/summary',
            '/api/admin/users',
            '/api/admin/elab/experiments',
            '/api/enseignant/dashboard/summary',
            '/api/enseignant/elab/assignments',
            '/api/eleve/dashboard/summary',
            '/api/eleve/elab/assignments',
            '/api/parent/dashboard/summary',
            "/api/parent/elab/children/{$this->studentA->id}/labs",
        ];

        foreach ($endpoints as $uri) {
            $this->getJson($uri)->assertStatus(401);
        }
    }

    public function test_student_cannot_access_admin_teacher_or_parent_routes(): void
    {
        $forbiddenForStudent = [
            ['GET',  '/api/admin/dashboard/summary'],
            ['GET',  '/api/admin/users'],
            ['GET',  '/api/admin/elab/experiments'],
            ['POST', '/api/admin/elab/experiments'],
            ['GET',  '/api/enseignant/dashboard/summary'],
            ['GET',  '/api/enseignant/degrees'],
            ['GET',  '/api/enseignant/elab/assignments'],
            ['POST', '/api/enseignant/elab/assignments'],
            ['POST', '/api/enseignant/grades'],
            ['GET',  '/api/parent/dashboard/summary'],
            ['GET',  '/api/parent/children'],
            ['GET',  "/api/parent/elab/children/{$this->studentA->id}/labs"],
        ];

        foreach ($forbiddenForStudent as [$method, $uri]) {
            $this->actingAs($this->studentA)
                ->json($method, $uri)
                ->assertStatus(403);
        }
    }

    public function test_parent_cannot_access_other_role_routes_or_unlinked_students(): void
    {
        $this->seed(LabExperimentSeeder::class);

        // Role namespace boundaries
        $this->actingAs($this->parentA)->getJson('/api/admin/dashboard/summary')->assertStatus(403);
        $this->actingAs($this->parentA)->getJson('/api/admin/users')->assertStatus(403);
        $this->actingAs($this->parentA)->getJson('/api/enseignant/dashboard/summary')->assertStatus(403);
        $this->actingAs($this->parentA)->getJson('/api/enseignant/elab/assignments')->assertStatus(403);
        $this->actingAs($this->parentA)->getJson('/api/eleve/dashboard/summary')->assertStatus(403);
        $this->actingAs($this->parentA)->getJson('/api/eleve/elab/assignments')->assertStatus(403);

        // Parent A can view own child (studentA)
        $this->actingAs($this->parentA)
            ->getJson("/api/parent/elab/children/{$this->studentA->id}/labs")
            ->assertStatus(200);

        // Parent A is blocked (403) from unlinked child (studentB) across all parent child endpoints
        $this->actingAs($this->parentA)->getJson("/api/parent/children/{$this->studentB->id}/grades")->assertStatus(403);
        $this->actingAs($this->parentA)->getJson("/api/parent/children/{$this->studentB->id}/ratings")->assertStatus(403);
        $this->actingAs($this->parentA)->getJson("/api/parent/elab/children/{$this->studentB->id}/labs")->assertStatus(403);
        $this->actingAs($this->parentA)->getJson("/api/parent/emploi-du-temps?child_id={$this->studentB->id}")->assertStatus(403);
        $this->actingAs($this->parentA)->getJson("/api/parent/monthly-plans?child_id={$this->studentB->id}")->assertStatus(403);
        $this->actingAs($this->parentA)->getJson("/api/parent/dashboard/summary?child_id={$this->studentB->id}")->assertStatus(403);
    }

    public function test_teacher_cannot_access_admin_routes_or_grade_unassigned_classes(): void
    {
        $this->seed(LabExperimentSeeder::class);
        $exp = LabExperiment::where('slug', 'physics-projectile-motion')->firstOrFail();

        // Teacher cannot access admin, student, or parent namespaces
        $this->actingAs($this->teacherA)->getJson('/api/admin/dashboard/summary')->assertStatus(403);
        $this->actingAs($this->teacherA)->getJson('/api/admin/users')->assertStatus(403);
        $this->actingAs($this->teacherA)->getJson('/api/admin/elab/experiments')->assertStatus(403);
        $this->actingAs($this->teacherA)->getJson('/api/eleve/elab/assignments')->assertStatus(403);
        $this->actingAs($this->teacherA)->getJson('/api/parent/dashboard/summary')->assertStatus(403);

        // Teacher A cannot assign traditional grade to studentB (unassigned classB)
        $this->actingAs($this->teacherA)->postJson('/api/enseignant/grades', [
            'student_id' => $this->studentB->id,
            'subject_id' => $this->physics->id,
            'term'       => 'S1',
            'exam_type'  => 'DS',
            'score'      => 15,
            'max_score'  => 20,
        ])->assertStatus(403);

        // Teacher A cannot create an E-Lab assignment for unassigned classB
        $this->actingAs($this->teacherA)->postJson('/api/enseignant/elab/assignments', [
            'experiment_id' => $exp->id,
            'class_id'      => $this->classB->id,
            'title'         => 'TP Classe Non Assignée',
            'max_score'     => 20,
        ])->assertStatus(403);

        // Teacher B creates valid E-Lab assignment for classB -> Teacher A cannot inspect, update, delete, or grade it
        $assignmentB = LabAssignment::create([
            'experiment_id' => $exp->id,
            'class_id'      => $this->classB->id,
            'teacher_id'    => $this->teacherB->id,
            'title'         => 'TP Classe B',
            'max_score'     => 20,
        ]);

        $submitRes = $this->actingAs($this->studentB)->postJson("/api/eleve/elab/assignments/{$assignmentB->id}/submit", [
            'recorded_data' => [
                'variables'    => ['angle_deg' => 45, 'v0' => 20],
                'measurements' => [['t' => 1.0, 'x' => 14.1, 'y' => 9.2]],
                'graph_points' => [['x' => 14.1, 'y' => 9.2]],
            ],
            'student_conclusion' => 'La portée maximale est atteinte à 45 degrés.',
        ])->assertStatus(200);

        $submissionBId = $submitRes->json('data.id');

        $this->actingAs($this->teacherA)->getJson("/api/enseignant/elab/assignments/{$assignmentB->id}/submissions")->assertStatus(403);
        $this->actingAs($this->teacherA)->putJson("/api/enseignant/elab/assignments/{$assignmentB->id}", ['title' => 'Hijack'])->assertStatus(403);
        $this->actingAs($this->teacherA)->deleteJson("/api/enseignant/elab/assignments/{$assignmentB->id}")->assertStatus(403);
        $this->actingAs($this->teacherA)->postJson("/api/enseignant/elab/submissions/{$submissionBId}/grade", [
            'score'            => 10,
            'teacher_feedback' => 'Unauthorized grade',
        ])->assertStatus(403);
    }

    public function test_end_to_end_elab_assignment_submission_and_grading_lifecycle(): void
    {
        $this->seed(LabExperimentSeeder::class);
        $titration = LabExperiment::where('slug', 'chemistry-acid-base-titration')->firstOrFail();

        // 1. Teacher A creates a customized E-Lab assignment for classA
        $createRes = $this->actingAs($this->teacherA)->postJson('/api/enseignant/elab/assignments', [
            'experiment_id'     => $titration->id,
            'class_id'          => $this->classA->id,
            'title'             => 'TP Dosage Acide-Base — Série 1',
            'custom_parameters' => ['acid_concentration' => 0.15, 'acid_volume_ml' => 20],
            'due_date'          => now()->addDays(5)->toIso8601String(),
            'max_score'         => 20,
        ])->assertStatus(201);

        $assignmentId = $createRes->json('data.id');
        $this->assertEquals(0.15, $createRes->json('data.effective_parameters.acid_concentration'));

        // Teacher A can update their own assignment title
        $this->actingAs($this->teacherA)->putJson("/api/enseignant/elab/assignments/{$assignmentId}", [
            'title' => 'TP Dosage Acide-Base — Série 1 (Révisé)',
        ])->assertStatus(200)
          ->assertJsonPath('data.title', 'TP Dosage Acide-Base — Série 1 (Révisé)');

        // 2. Student A views assignment, saves draft progress, then submits final data
        $this->actingAs($this->studentA)
            ->getJson("/api/eleve/elab/assignments/{$assignmentId}")
            ->assertStatus(200)
            ->assertJsonPath('data.experiment.slug', 'chemistry-acid-base-titration');

        $this->actingAs($this->studentA)
            ->putJson("/api/eleve/elab/assignments/{$assignmentId}/progress", [
                'recorded_data' => [
                    'variables'    => ['vb_ml' => 10, 'ph' => 1.8],
                    'measurements' => [['vb_ml' => 0, 'ph' => 0.82], ['vb_ml' => 10, 'ph' => 1.8]],
                    'graph_points' => [['x' => 0, 'y' => 0.82], ['x' => 10, 'y' => 1.8]],
                ],
                'student_conclusion' => 'Mesures initiales enregistrées.',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'in_progress');

        $submitRes = $this->actingAs($this->studentA)
            ->postJson("/api/eleve/elab/assignments/{$assignmentId}/submit", [
                'recorded_data' => [
                    'variables'    => ['vb_ml' => 30, 'ph' => 7.0],
                    'measurements' => [
                        ['vb_ml' => 0,  'ph' => 0.82],
                        ['vb_ml' => 15, 'ph' => 1.52],
                        ['vb_ml' => 30, 'ph' => 7.0],
                        ['vb_ml' => 40, 'ph' => 12.1],
                    ],
                    'graph_points' => [
                        ['x' => 0,  'y' => 0.82],
                        ['x' => 15, 'y' => 1.52],
                        ['x' => 30, 'y' => 7.0],
                        ['x' => 40, 'y' => 12.1],
                    ],
                ],
                'student_conclusion' => "Le saut de pH se situe à V_E = 30 mL avec pH_E = 7,0, confirmant C_a = 0,15 mol/L.",
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'submitted');

        $submissionId = $submitRes->json('data.id');
        $this->assertNotNull($submitRes->json('data.submitted_at'));

        // 3. Teacher A reviews submissions and grades Student A (invalid negative / over-max rejected)
        $this->actingAs($this->teacherA)
            ->postJson("/api/enseignant/elab/submissions/{$submissionId}/grade", ['score' => -1])
            ->assertStatus(422);

        $this->actingAs($this->teacherA)
            ->postJson("/api/enseignant/elab/submissions/{$submissionId}/grade", ['score' => 21])
            ->assertStatus(422);

        $this->actingAs($this->teacherA)
            ->postJson("/api/enseignant/elab/submissions/{$submissionId}/grade", [
                'score'            => 19,
                'teacher_feedback' => 'Détermination exacte du point d\'équivalence et courbe très propre.',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'graded')
            ->assertJsonPath('data.score', 19);

        // 4. Student A sees graded score & feedback, and cannot overwrite after grading (409)
        $this->actingAs($this->studentA)
            ->getJson("/api/eleve/elab/assignments/{$assignmentId}")
            ->assertStatus(200)
            ->assertJsonPath('data.my_submission.status', 'graded')
            ->assertJsonPath('data.my_submission.score', 19);

        $this->actingAs($this->studentA)
            ->postJson("/api/eleve/elab/assignments/{$assignmentId}/submit", [
                'recorded_data' => ['variables' => ['vb_ml' => 5]],
            ])
            ->assertStatus(409);

        // 5. Parent A sees graded summary for linked child
        $this->actingAs($this->parentA)
            ->getJson("/api/parent/elab/children/{$this->studentA->id}/labs")
            ->assertStatus(200)
            ->assertJsonPath('summary.total', 1)
            ->assertJsonPath('summary.graded', 1)
            ->assertJsonPath('summary.avg_pct', 95);

        // 6. Teacher A can delete own assignment cleanly
        $this->actingAs($this->teacherA)
            ->deleteJson("/api/enseignant/elab/assignments/{$assignmentId}")
            ->assertStatus(200);
    }
}
