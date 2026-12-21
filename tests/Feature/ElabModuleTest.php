<?php

namespace Tests\Feature;

use App\Models\Degree;
use App\Models\LabAssignment;
use App\Models\LabExperiment;
use App\Models\LabSubmission;
use App\Models\Subject;
use App\Models\Timetable;
use App\Models\User;
use Database\Seeders\LabExperimentSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class ElabModuleTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        foreach (['superadmin', 'admin', 'teacher', 'student', 'parent', 'boursier'] as $r) {
            Role::findOrCreate($r);
        }
    }

    public function test_seeder_populates_physics_chemistry_and_math_experiments_idempotently(): void
    {
        $this->seed(LabExperimentSeeder::class);

        $this->assertEquals(45, LabExperiment::count());
        $this->assertEquals(10, LabExperiment::forSubject('math')->count());
        $this->assertEquals(10, LabExperiment::forSubject('physics')->count());
        $this->assertEquals(10, LabExperiment::forSubject('chemistry')->count());
        $this->assertEquals(15, LabExperiment::forSubject('svt')->count());

        // Customize an existing experiment and re-run seeder -> existing record MUST be skipped (not overwritten)
        $existing = LabExperiment::where('slug', 'physics-ohms-law-circuit')->firstOrFail();
        $existing->update(['title' => 'Titre personnalisé conservé', 'is_active' => false]);

        $this->seed(LabExperimentSeeder::class);

        $this->assertEquals(45, LabExperiment::count());
        $existing->refresh();
        $this->assertEquals('Titre personnalisé conservé', $existing->title);
        $this->assertFalse($existing->is_active);
    }

    public function test_admin_can_manage_and_toggle_experiments_while_non_admins_are_blocked(): void
    {
        $this->seed(LabExperimentSeeder::class);

        $admin = User::factory()->create(['role' => 'admin']);
        $admin->assignRole('admin');
        $teacher = User::factory()->create(['role' => 'teacher']);
        $teacher->assignRole('teacher');
        $student = User::factory()->create(['role' => 'student']);
        $student->assignRole('student');

        $exp = LabExperiment::first();

        // Teacher & student cannot toggle or create experiments
        $this->actingAs($teacher)->patchJson("/api/admin/elab/experiments/{$exp->id}/toggle")->assertStatus(403);
        $this->actingAs($student)->patchJson("/api/admin/elab/experiments/{$exp->id}/toggle")->assertStatus(403);

        // Admin can toggle experiment off -> student sandbox returns 403
        $this->actingAs($admin)
            ->patchJson("/api/admin/elab/experiments/{$exp->id}/toggle")
            ->assertStatus(200)
            ->assertJsonPath('data.is_active', false);

        $this->actingAs($student)
            ->getJson("/api/eleve/elab/sandbox/{$exp->slug}")
            ->assertStatus(403);

        // Admin toggles back on -> student sandbox succeeds
        $this->actingAs($admin)
            ->patchJson("/api/admin/elab/experiments/{$exp->id}/toggle", ['is_active' => true])
            ->assertStatus(200)
            ->assertJsonPath('data.is_active', true);

        $this->actingAs($student)
            ->getJson("/api/eleve/elab/sandbox/{$exp->slug}")
            ->assertStatus(200)
            ->assertJsonPath('mode', 'sandbox');
    }

    public function test_full_teacher_student_parent_elab_workflow_with_strict_rbac(): void
    {
        $this->seed(LabExperimentSeeder::class);

        $classA  = Degree::create(['name' => '1BAC SM', 'slug' => '1bac-sm-elab']);
        $classB  = Degree::create(['name' => '2BAC PC', 'slug' => '2bac-pc-elab']);
        $subject = Subject::create(['name' => 'Physique', 'code' => 'PC']);

        $teacherA = User::factory()->create(['role' => 'teacher', 'subject_id' => $subject->id]);
        $teacherA->assignRole('teacher');
        $teacherB = User::factory()->create(['role' => 'teacher', 'subject_id' => $subject->id]);
        $teacherB->assignRole('teacher');

        // Assign Teacher A strictly to Class A
        Timetable::create([
            'degree_id'   => $classA->id,
            'subject_id'  => $subject->id,
            'teacher_id'  => $teacherA->id,
            'day_of_week' => 1,
            'start_time'  => '08:00:00',
            'end_time'    => '09:30:00',
        ]);

        $parentA = User::factory()->create(['role' => 'parent']);
        $parentA->assignRole('parent');
        $parentB = User::factory()->create(['role' => 'parent']);
        $parentB->assignRole('parent');

        $studentA = User::factory()->create([
            'role'              => 'student',
            'degree_id'         => $classA->id,
            'student_parent_id' => $parentA->id,
        ]);
        $studentA->assignRole('student');

        $studentB = User::factory()->create([
            'role'              => 'student',
            'degree_id'         => $classB->id,
            'student_parent_id' => $parentB->id,
        ]);
        $studentB->assignRole('student');

        $exp = LabExperiment::where('slug', 'physics-ohms-law-circuit')->firstOrFail();

        // 1. Teacher A CANNOT assign to unassigned Class B -> 403
        $this->actingAs($teacherA)->postJson('/api/enseignant/elab/assignments', [
            'experiment_id' => $exp->id,
            'class_id'      => $classB->id,
            'title'         => 'TP Unauthorized',
        ])->assertStatus(403);

        // 2. Teacher A assigns experiment to Class A with custom resistance parameter
        $assignRes = $this->actingAs($teacherA)->postJson('/api/enseignant/elab/assignments', [
            'experiment_id'     => $exp->id,
            'class_id'          => $classA->id,
            'title'             => "TP Loi d'Ohm — R = 220 Ω",
            'custom_parameters' => ['resistance_ohm' => 220],
            'due_date'          => now()->addDays(7)->toIso8601String(),
            'max_score'         => 20,
        ])->assertStatus(201);

        $assignmentId = $assignRes->json('data.id');
        $this->assertEquals(220, $assignRes->json('data.effective_parameters.resistance_ohm'));

        // 3. Student B (in Class B) CANNOT view or submit Class A's assignment -> 403
        $this->actingAs($studentB)->getJson("/api/eleve/elab/assignments/{$assignmentId}")->assertStatus(403);
        $this->actingAs($studentB)->postJson("/api/eleve/elab/assignments/{$assignmentId}/submit", [
            'recorded_data' => ['variables' => ['voltage' => 6]],
        ])->assertStatus(403);

        // 4. Student A views assignments, saves draft progress, then submits
        $this->actingAs($studentA)
            ->getJson('/api/eleve/elab/assignments')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data');

        $this->actingAs($studentA)
            ->putJson("/api/eleve/elab/assignments/{$assignmentId}/progress", [
                'recorded_data' => [
                    'variables'    => ['resistance_ohm' => 220, 'voltage_v' => 4],
                    'measurements' => [['u' => 2, 'i_ma' => 9.1], ['u' => 4, 'i_ma' => 18.2]],
                    'graph_points' => [['x' => 0.0091, 'y' => 2], ['x' => 0.0182, 'y' => 4]],
                ],
                'student_conclusion' => 'Brouillon en cours.',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'in_progress');

        $submitRes = $this->actingAs($studentA)
            ->postJson("/api/eleve/elab/assignments/{$assignmentId}/submit", [
                'recorded_data' => [
                    'variables'    => ['resistance_ohm' => 220],
                    'measurements' => [
                        ['u' => 2, 'i_ma' => 9.09],
                        ['u' => 6, 'i_ma' => 27.27],
                        ['u' => 10, 'i_ma' => 45.45],
                    ],
                    'graph_points' => [
                        ['x' => 0.00909, 'y' => 2],
                        ['x' => 0.02727, 'y' => 6],
                        ['x' => 0.04545, 'y' => 10],
                    ],
                ],
                'student_conclusion' => 'La courbe U = f(I) est une droite passant par l\'origine de pente 220 Ohms.',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'submitted');

        $submissionId = $submitRes->json('data.id');

        // 5. Teacher B CANNOT view submissions or grade Teacher A's assignment -> 403
        $this->actingAs($teacherB)->getJson("/api/enseignant/elab/assignments/{$assignmentId}/submissions")->assertStatus(403);
        $this->actingAs($teacherB)->postJson("/api/enseignant/elab/submissions/{$submissionId}/grade", [
            'score' => 15,
        ])->assertStatus(403);

        // 6. Teacher A cannot exceed max_score (20) -> 422
        $this->actingAs($teacherA)->postJson("/api/enseignant/elab/submissions/{$submissionId}/grade", [
            'score' => 25,
        ])->assertStatus(422);

        // 7. Teacher A views submissions & grades Student A
        $this->actingAs($teacherA)
            ->getJson("/api/enseignant/elab/assignments/{$assignmentId}/submissions")
            ->assertStatus(200)
            ->assertJsonCount(1, 'data');

        $this->actingAs($teacherA)
            ->postJson("/api/enseignant/elab/submissions/{$submissionId}/grade", [
                'score'            => 18.5,
                'teacher_feedback' => 'Excellente analyse graphique et conclusion précise.',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'graded')
            ->assertJsonPath('data.score', 18.5);

        // 8. Student A cannot modify a graded submission -> 409
        $this->actingAs($studentA)
            ->putJson("/api/eleve/elab/assignments/{$assignmentId}/progress", [
                'recorded_data' => ['variables' => ['voltage' => 12]],
            ])
            ->assertStatus(409);

        // 9. Parent A sees child's graded lab (read-only); Parent B gets 403 (IDOR blocked)
        $this->actingAs($parentA)
            ->getJson("/api/parent/elab/children/{$studentA->id}/labs")
            ->assertStatus(200)
            ->assertJsonPath('summary.graded', 1)
            ->assertJsonPath('data.0.score', 18.5)
            ->assertJsonPath('data.0.status', 'graded');

        $this->actingAs($parentB)
            ->getJson("/api/parent/elab/children/{$studentA->id}/labs")
            ->assertStatus(403);
    }

    public function test_json_payload_validation_blocks_oversized_xss_and_deep_payloads(): void
    {
        $this->seed(LabExperimentSeeder::class);

        $class   = Degree::create(['name' => 'TC', 'slug' => 'tc-json-sec']);
        $subject = Subject::create(['name' => 'Chimie', 'code' => 'CH']);
        $teacher = User::factory()->create(['role' => 'teacher', 'subject_id' => $subject->id]);
        $teacher->assignRole('teacher');
        $student = User::factory()->create(['role' => 'student', 'degree_id' => $class->id]);
        $student->assignRole('student');

        Timetable::create([
            'degree_id'   => $class->id,
            'subject_id'  => $subject->id,
            'teacher_id'  => $teacher->id,
            'day_of_week' => 2,
            'start_time'  => '10:00:00',
            'end_time'    => '11:00:00',
        ]);

        $exp = LabExperiment::forSubject('chemistry')->firstOrFail();

        // Malicious XSS inside custom_parameters -> 422
        $this->actingAs($teacher)->postJson('/api/enseignant/elab/assignments', [
            'experiment_id'     => $exp->id,
            'class_id'          => $class->id,
            'title'             => 'TP Chimie',
            'custom_parameters' => ['label' => '<script>alert(1)</script>'],
        ])->assertStatus(422)
          ->assertJsonValidationErrors(['custom_parameters']);

        // Deeply nested JSON inside custom_parameters -> 422
        $this->actingAs($teacher)->postJson('/api/enseignant/elab/assignments', [
            'experiment_id'     => $exp->id,
            'class_id'          => $class->id,
            'title'             => 'TP Chimie',
            'custom_parameters' => ['a' => ['b' => ['c' => ['d' => 1]]]],
        ])->assertStatus(422)
          ->assertJsonValidationErrors(['custom_parameters']);

        $assignment = LabAssignment::create([
            'experiment_id' => $exp->id,
            'class_id'      => $class->id,
            'teacher_id'    => $teacher->id,
            'title'         => 'TP Valide',
            'max_score'     => 20,
        ]);

        // Prototype pollution key inside recorded_data -> 422
        $this->actingAs($student)->putJson("/api/eleve/elab/assignments/{$assignment->id}/progress", [
            'recorded_data' => [
                'variables' => ['__proto__' => 'polluted'],
            ],
        ])->assertStatus(422)
          ->assertJsonValidationErrors(['recorded_data']);

        // Oversized recorded_data (> 64KB) -> 422
        $hugePoints = [];
        for ($i = 0; $i < 490; $i++) {
            $hugePoints[] = ['x' => $i, 'y' => $i * 2, 'meta' => str_repeat('A', 200)];
        }
        $this->actingAs($student)->putJson("/api/eleve/elab/assignments/{$assignment->id}/progress", [
            'recorded_data' => ['graph_points' => $hugePoints],
        ])->assertStatus(422)
          ->assertJsonValidationErrors(['recorded_data']);
    }

    public function test_admin_can_restrict_and_reopen_elab_student_access_without_blocking_staff(): void
    {
        $this->seed(LabExperimentSeeder::class);

        $class = Degree::create(['name' => 'TC Gate', 'slug' => 'tc-elab-gate']);
        $admin = User::factory()->create(['role' => 'admin']);
        $admin->assignRole('admin');
        $teacher = User::factory()->create(['role' => 'teacher']);
        $teacher->assignRole('teacher');
        $student = User::factory()->create(['role' => 'student', 'degree_id' => $class->id]);
        $student->assignRole('student');

        // 1. Default open: student can access E-Lab
        $this->actingAs($student)->getJson('/api/elab/access')
            ->assertStatus(200)
            ->assertJsonPath('student_access_enabled', true)
            ->assertJsonPath('can_open_elab', true);

        $this->actingAs($student)->getJson('/api/eleve/elab/sandbox')->assertStatus(200);

        // 2. Non-admin cannot toggle setting
        $this->actingAs($student)->patchJson('/api/admin/elab/settings/student-access', [
            'student_access_enabled' => false,
        ])->assertStatus(403);
        $this->actingAs($teacher)->patchJson('/api/admin/elab/settings/student-access', [
            'student_access_enabled' => false,
        ])->assertStatus(403);

        // 3. Admin restricts E-Lab for students (preprod mode)
        $this->actingAs($admin)->patchJson('/api/admin/elab/settings/student-access', [
            'student_access_enabled' => false,
        ])->assertStatus(200)
          ->assertJsonPath('student_access_enabled', false);

        // 4. Student is blocked (403 elab_restricted) across ALL student & shared E-Lab endpoints
        $this->actingAs($student)->getJson('/api/elab/access')
            ->assertStatus(200)
            ->assertJsonPath('student_access_enabled', false)
            ->assertJsonPath('can_open_elab', false);

        $this->actingAs($student)->getJson('/api/eleve/elab/sandbox')
            ->assertStatus(403)
            ->assertJsonPath('error', 'elab_restricted');

        $this->actingAs($student)->getJson('/api/eleve/elab/assignments')
            ->assertStatus(403)
            ->assertJsonPath('error', 'elab_restricted');

        $this->actingAs($student)->getJson('/api/student/elab/sandbox')
            ->assertStatus(403)
            ->assertJsonPath('error', 'elab_restricted');

        $this->actingAs($student)->getJson('/api/elab/experiments')
            ->assertStatus(403)
            ->assertJsonPath('error', 'elab_restricted');

        // 5. Admin & Teacher keep full access even while restricted for students
        $this->actingAs($admin)->getJson('/api/admin/elab/experiments')->assertStatus(200);
        $this->actingAs($teacher)->getJson('/api/elab/experiments')->assertStatus(200);

        // 6. Admin reopens E-Lab for students -> student regains immediate 200 access
        $this->actingAs($admin)->patchJson('/api/admin/elab/settings/student-access', [
            'student_access_enabled' => true,
        ])->assertStatus(200)
          ->assertJsonPath('student_access_enabled', true);

        $this->actingAs($student)->getJson('/api/eleve/elab/sandbox')->assertStatus(200);
        $this->actingAs($student)->getJson('/api/elab/experiments')->assertStatus(200);
    }

    public function test_teacher_elab_strict_subject_scoping_informatique_full_access_and_future_disciplines(): void
    {
        $this->seed(LabExperimentSeeder::class);

        $classA = Degree::create(['name' => 'TC Sciences', 'slug' => 'tc-sciences-elab-scope']);

        $makeTeacher = function (?string $name, ?string $code) use ($classA): User {
            $subject = $name ? Subject::create(['name' => $name, 'code' => $code]) : null;
            $t = User::factory()->create([
                'role'       => 'teacher',
                'subject_id' => $subject?->id,
            ]);
            $t->assignRole('teacher');

            if ($subject) {
                Timetable::create([
                    'degree_id'   => $classA->id,
                    'subject_id'  => $subject->id,
                    'teacher_id'  => $t->id,
                    'day_of_week' => 1,
                    'start_time'  => '08:00:00',
                    'end_time'    => '10:00:00',
                ]);
            }

            return $t;
        };

        $pcTeacher      = $makeTeacher('Physique & Chimie', 'PC');
        $svtTeacher     = $makeTeacher('Science de la vie & terre', 'SVT');
        $mathTeacher    = $makeTeacher('Mathematique', 'MATH');
        $infoTeacher    = $makeTeacher('Informatique', 'INFO');
        $englishTeacher = $makeTeacher('Anglais', 'ANG');
        $arabicTeacher  = $makeTeacher('Arabe', 'ARAB');
        $hgTeacher      = $makeTeacher('Histoire-Geographie', 'HIS-GEO');
        $islTeacher     = $makeTeacher('Education-Islamique', 'EDUC-ISL');
        $frTeacher      = $makeTeacher('Français', 'FR');
        $philoTeacher   = $makeTeacher('Philosophie', 'PHILO');
        $noSubjTeacher  = $makeTeacher(null, null);

        $mathExp = LabExperiment::where('subject', 'math')->firstOrFail();
        $physExp = LabExperiment::where('subject', 'physics')->firstOrFail();
        $chemExp = LabExperiment::where('subject', 'chemistry')->firstOrFail();
        $svtExp  = LabExperiment::where('subject', 'svt')->firstOrFail();

        // 1. Physique-Chimie teacher -> ONLY physics (10) + chemistry (10) = 20
        $this->actingAs($pcTeacher)->getJson('/api/elab/experiments?per_page=100')
            ->assertOk()
            ->assertJsonCount(20, 'data')
            ->assertJsonPath('elab_scope.allowed_subjects', ['physics', 'chemistry']);

        $this->actingAs($pcTeacher)->getJson('/api/elab/experiments?subject=math')->assertOk()->assertJsonCount(0, 'data');
        $this->actingAs($pcTeacher)->getJson('/api/elab/experiments?subject=svt')->assertOk()->assertJsonCount(0, 'data');
        $this->actingAs($pcTeacher)->getJson("/api/elab/experiments/{$physExp->slug}")->assertOk();
        $this->actingAs($pcTeacher)->getJson("/api/elab/experiments/{$chemExp->slug}")->assertOk();
        $this->actingAs($pcTeacher)->getJson("/api/elab/experiments/{$mathExp->slug}")->assertStatus(403);
        $this->actingAs($pcTeacher)->getJson("/api/elab/experiments/{$svtExp->slug}")->assertStatus(403);
        $this->actingAs($pcTeacher)->postJson('/api/enseignant/elab/assignments', [
            'experiment_id' => $mathExp->id,
            'class_id'      => $classA->id,
            'title'         => 'Forbidden Math TP',
        ])->assertStatus(403);

        // 2. SVT teacher -> ONLY svt (15: Biologie & Géologie)
        $this->actingAs($svtTeacher)->getJson('/api/elab/experiments?per_page=100')
            ->assertOk()
            ->assertJsonCount(15, 'data')
            ->assertJsonPath('elab_scope.allowed_subjects', ['svt']);

        $this->actingAs($svtTeacher)->getJson("/api/elab/experiments/{$svtExp->slug}")->assertOk();
        $this->actingAs($svtTeacher)->getJson("/api/elab/experiments/{$physExp->slug}")->assertStatus(403);
        $this->actingAs($svtTeacher)->getJson("/api/elab/experiments/{$mathExp->slug}")->assertStatus(403);
        $this->actingAs($svtTeacher)->postJson('/api/enseignant/elab/assignments', [
            'experiment_id' => $chemExp->id,
            'class_id'      => $classA->id,
            'title'         => 'Forbidden Chemistry TP',
        ])->assertStatus(403);

        // 3. Math teacher -> ONLY math (10)
        $this->actingAs($mathTeacher)->getJson('/api/elab/experiments?per_page=100')
            ->assertOk()
            ->assertJsonCount(10, 'data')
            ->assertJsonPath('elab_scope.allowed_subjects', ['math']);

        $this->actingAs($mathTeacher)->getJson("/api/elab/experiments/{$mathExp->slug}")->assertOk();
        $this->actingAs($mathTeacher)->getJson("/api/elab/experiments/{$physExp->slug}")->assertStatus(403);
        $this->actingAs($mathTeacher)->getJson("/api/elab/experiments/{$svtExp->slug}")->assertStatus(403);

        // 4. Informatique teacher -> FULL access to ALL 45 E-Lab experiments!
        $this->actingAs($infoTeacher)->getJson('/api/elab/experiments?per_page=100')
            ->assertOk()
            ->assertJsonCount(45, 'data')
            ->assertJsonPath('elab_scope.has_full_access', true)
            ->assertJsonPath('elab_scope.is_informatique_super', true);

        $this->actingAs($infoTeacher)->getJson("/api/elab/experiments/{$mathExp->slug}")->assertOk();
        $this->actingAs($infoTeacher)->getJson("/api/elab/experiments/{$physExp->slug}")->assertOk();
        $this->actingAs($infoTeacher)->getJson("/api/elab/experiments/{$chemExp->slug}")->assertOk();
        $this->actingAs($infoTeacher)->getJson("/api/elab/experiments/{$svtExp->slug}")->assertOk();

        // 5. Other teachers (Anglais, Arabe, Histoire-Géo, Éd. Islamique, Français, Philo, Sans matière) -> ZERO experiments & 403 on science labs
        foreach ([$englishTeacher, $arabicTeacher, $hgTeacher, $islTeacher, $frTeacher, $philoTeacher, $noSubjTeacher] as $other) {
            $this->actingAs($other)->getJson('/api/elab/experiments?per_page=100')
                ->assertOk()
                ->assertJsonCount(0, 'data');

            $this->actingAs($other)->getJson("/api/elab/experiments/{$physExp->slug}")->assertStatus(403);
            $this->actingAs($other)->getJson("/api/elab/experiments/{$mathExp->slug}")->assertStatus(403);
            $this->actingAs($other)->getJson("/api/elab/experiments/{$svtExp->slug}")->assertStatus(403);
        }

        // 6. Future-proof check: adding an English lab unlocks it ONLY for English teacher (+ Info teacher & Admin)
        $englishExp = LabExperiment::create([
            'subject'            => 'english',
            'title'              => 'Phonetics & Listening Lab',
            'slug'               => 'english-phonetics-lab',
            'description'        => 'Interactive pronunciation & comprehension workbench.',
            'difficulty_level'   => 'beginner',
            'simulation_type'    => 'english_phonetics',
            'default_parameters' => ['accent' => 'uk'],
            'instructions'       => ['steps' => ['Listen and repeat']],
            'is_active'          => true,
        ]);

        $this->actingAs($englishTeacher)->getJson('/api/elab/experiments?per_page=100')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.slug', 'english-phonetics-lab');
        $this->actingAs($englishTeacher)->getJson("/api/elab/experiments/{$englishExp->slug}")->assertOk();

        // Arabic & Math teachers still CANNOT see the English lab
        $this->actingAs($arabicTeacher)->getJson('/api/elab/experiments?per_page=100')->assertOk()->assertJsonCount(0, 'data');
        $this->actingAs($arabicTeacher)->getJson("/api/elab/experiments/{$englishExp->slug}")->assertStatus(403);
        $this->actingAs($mathTeacher)->getJson("/api/elab/experiments/{$englishExp->slug}")->assertStatus(403);

        // Informatique teacher automatically sees ALL 46 experiments including the new English lab!
        $this->actingAs($infoTeacher)->getJson('/api/elab/experiments?per_page=100')
            ->assertOk()
            ->assertJsonCount(46, 'data');
    }
}
