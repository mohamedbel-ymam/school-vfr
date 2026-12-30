<?php

namespace Tests\Feature;

use App\Models\Degree;
use App\Models\LabExperiment;
use App\Models\Subject;
use App\Models\Timetable;
use App\Models\User;
use Database\Seeders\LabExperimentSeeder;
use Database\Seeders\MathFunctionsAnalysisElabSeeder;
use Database\Seeders\MathSpatialGeometryElabSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class ElabCourseDedicatedExperimentsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        foreach (['superadmin', 'admin', 'teacher', 'student', 'parent', 'boursier'] as $r) {
            Role::findOrCreate($r);
        }
    }

    public function test_legacy_experiments_stay_open_while_course_dedicated_experiments_require_teacher_assignment(): void
    {
        $this->seed(LabExperimentSeeder::class);

        $level2Bac = Degree::create(['name' => '2ème Année Bac', 'slug' => '2eme-annee-bac']);
        $level1Bac = Degree::create(['name' => '1ère Année Bac', 'slug' => '1ere-annee-bac']);

        $physSubject = Subject::create(['name' => 'Physique-Chimie', 'code' => 'PC']);
        $mathSubject = Subject::create(['name' => 'Mathématiques', 'code' => 'MATH']);
        $infoSubject = Subject::create(['name' => 'Informatique', 'code' => 'INFO']);

        $admin = User::factory()->create(['role' => 'admin']);
        $admin->assignRole('admin');

        $physTeacher = User::factory()->create(['role' => 'teacher', 'subject_id' => $physSubject->id]);
        $physTeacher->assignRole('teacher');

        $mathTeacher = User::factory()->create(['role' => 'teacher', 'subject_id' => $mathSubject->id]);
        $mathTeacher->assignRole('teacher');

        $infoTeacher = User::factory()->create(['role' => 'teacher', 'subject_id' => $infoSubject->id]);
        $infoTeacher->assignRole('teacher');

        Timetable::create([
            'degree_id'   => $level2Bac->id,
            'subject_id'  => $physSubject->id,
            'teacher_id'  => $physTeacher->id,
            'day_of_week' => 1,
            'start_time'  => '08:00:00',
            'end_time'    => '10:00:00',
        ]);

        $student2Bac = User::factory()->create(['role' => 'student', 'degree_id' => $level2Bac->id]);
        $student2Bac->assignRole('student');

        $student1Bac = User::factory()->create(['role' => 'student', 'degree_id' => $level1Bac->id]);
        $student1Bac->assignRole('student');

        // All seeded legacy experiments MUST default to requires_assignment = false (always open)
        $legacyExp = LabExperiment::where('slug', 'physics-ohms-law-circuit')->firstOrFail();
        $this->assertFalse((bool) $legacyExp->requires_assignment);

        // Create a new course-dedicated Physics experiment (requires_assignment = true)
        $courseExp = LabExperiment::create([
            'subject'             => 'physics',
            'title'               => 'Diffraction de la lumière (Cours 2BAC)',
            'slug'                => 'physics-course-diffraction-2bac',
            'description'         => 'Expérience dédiée au chapitre Ondes lumineuses de 2ème Année Bac.',
            'difficulty_level'    => 'intermediate',
            'simulation_type'     => 'wave_interference',
            'default_parameters'  => ['freq_hz' => 2.0],
            'instructions'        => ['objectives' => ['Mesurer la largeur de la tache centrale']],
            'is_active'           => true,
            'requires_assignment' => true,
            'target_level'        => '2ème Année Bac',
            'course_chapter'      => 'Ondes lumineuses',
        ]);

        // 1. Legacy experiment remains open in student sandbox for BOTH students
        $this->actingAs($student2Bac)
            ->getJson("/api/eleve/elab/sandbox/{$legacyExp->slug}")
            ->assertOk();

        $this->actingAs($student1Bac)
            ->getJson("/api/eleve/elab/sandbox/{$legacyExp->slug}")
            ->assertOk();

        // 2. Course-dedicated experiment is HIDDEN from student sandbox list & direct access BEFORE assignment
        $sandboxList = $this->actingAs($student2Bac)
            ->getJson('/api/eleve/elab/sandbox?per_page=100')
            ->assertOk();
        $sandboxSlugs = collect($sandboxList->json('data'))->pluck('slug')->all();
        $this->assertContains($legacyExp->slug, $sandboxSlugs);
        $this->assertNotContains($courseExp->slug, $sandboxSlugs);

        $this->actingAs($student2Bac)
            ->getJson("/api/eleve/elab/sandbox/{$courseExp->slug}")
            ->assertStatus(403);

        $this->actingAs($student2Bac)
            ->getJson("/api/elab/experiments/{$courseExp->slug}")
            ->assertStatus(403);

        // 3. Concerned Physics teacher (and Informatique teacher + Admin) CAN see & preview it
        $physCatalog = $this->actingAs($physTeacher)
            ->getJson('/api/elab/experiments?per_page=100')
            ->assertOk();
        $physSlugs = collect($physCatalog->json('data'))->pluck('slug')->all();
        $this->assertContains($courseExp->slug, $physSlugs);

        $this->actingAs($physTeacher)
            ->getJson("/api/elab/experiments/{$courseExp->slug}")
            ->assertOk()
            ->assertJsonPath('data.requires_assignment', true)
            ->assertJsonPath('data.target_level', '2ème Année Bac')
            ->assertJsonPath('data.course_chapter', 'Ondes lumineuses');

        $this->actingAs($infoTeacher)
            ->getJson("/api/elab/experiments/{$courseExp->slug}")
            ->assertOk();

        $this->actingAs($admin)
            ->getJson("/api/elab/experiments/{$courseExp->slug}")
            ->assertOk();

        // 4. Math teacher CANNOT see or open the Physics course-dedicated experiment (strict subject isolation)
        $mathCatalog = $this->actingAs($mathTeacher)
            ->getJson('/api/elab/experiments?per_page=100')
            ->assertOk();
        $this->assertNotContains($courseExp->slug, collect($mathCatalog->json('data'))->pluck('slug')->all());

        $this->actingAs($mathTeacher)
            ->getJson("/api/elab/experiments/{$courseExp->slug}")
            ->assertStatus(403);

        // 5. Physics teacher assigns the course-dedicated experiment specifically to 2ème Année Bac
        $assignRes = $this->actingAs($physTeacher)
            ->postJson('/api/enseignant/elab/assignments', [
                'experiment_id' => $courseExp->id,
                'class_id'      => $level2Bac->id,
                'title'         => 'TP Cours — Diffraction 2BAC',
                'max_score'     => 20,
            ])
            ->assertStatus(201);

        $assignmentId = $assignRes->json('data.id');

        // 6. Now 2BAC student sees it in "Mes TP assignés" AND can open it; 1BAC student is STILL blocked!
        $student2BacAssignments = $this->actingAs($student2Bac)
            ->getJson('/api/eleve/elab/assignments')
            ->assertOk();
        $this->assertContains($assignmentId, collect($student2BacAssignments->json('data'))->pluck('id')->all());

        $this->actingAs($student2Bac)
            ->getJson("/api/eleve/elab/assignments/{$assignmentId}")
            ->assertOk();

        $this->actingAs($student2Bac)
            ->getJson("/api/eleve/elab/sandbox/{$courseExp->slug}")
            ->assertOk();

        // Still hidden from Free Explore sandbox list (stays organized in Mes TP assignés)
        $sandboxListAfter = $this->actingAs($student2Bac)
            ->getJson('/api/eleve/elab/sandbox?per_page=100')
            ->assertOk();
        $this->assertNotContains($courseExp->slug, collect($sandboxListAfter->json('data'))->pluck('slug')->all());

        // 1BAC student STILL cannot see or open it
        $this->actingAs($student1Bac)
            ->getJson("/api/eleve/elab/assignments/{$assignmentId}")
            ->assertStatus(403);

        $this->actingAs($student1Bac)
            ->getJson("/api/eleve/elab/sandbox/{$courseExp->slug}")
            ->assertStatus(403);
    }

    public function test_math_2bac_spatial_geometry_seeder_is_idempotent_and_strictly_scoped_to_math_teacher(): void
    {
        $this->seed(MathSpatialGeometryElabSeeder::class);
        $this->seed(MathSpatialGeometryElabSeeder::class); // idempotent

        $seeded = LabExperiment::where('simulation_type', 'spatial_geometry_3d')->get();
        $this->assertCount(6, $seeded);

        foreach ($seeded as $exp) {
            $this->assertEquals('math', $exp->subject);
            $this->assertTrue($exp->requires_assignment);
            $this->assertEquals('2ème Année Bac', $exp->target_level);
            $this->assertEquals("La Géométrie dans l'espace", $exp->course_chapter);
        }

        $level2Bac = Degree::create(['name' => '2ème Année Bac', 'slug' => '2bac-math-geo']);
        $mathSubject = Subject::create(['name' => 'Mathématiques', 'code' => 'MATH']);
        $physSubject = Subject::create(['name' => 'Physique-Chimie', 'code' => 'PC']);

        $mathTeacher = User::factory()->create(['role' => 'teacher', 'subject_id' => $mathSubject->id]);
        $mathTeacher->assignRole('teacher');

        $physTeacher = User::factory()->create(['role' => 'teacher', 'subject_id' => $physSubject->id]);
        $physTeacher->assignRole('teacher');

        Timetable::create([
            'degree_id'   => $level2Bac->id,
            'subject_id'  => $mathSubject->id,
            'teacher_id'  => $mathTeacher->id,
            'day_of_week' => 2,
            'start_time'  => '10:00:00',
            'end_time'    => '12:00:00',
        ]);

        $student2Bac = User::factory()->create(['role' => 'student', 'degree_id' => $level2Bac->id]);
        $student2Bac->assignRole('student');

        // Math teacher sees all 6 experiments; Physics teacher sees 0 of them
        $mathRes = $this->actingAs($mathTeacher)->getJson('/api/elab/experiments?per_page=100')->assertOk();
        $this->assertCount(6, collect($mathRes->json('data'))->where('simulation_type', 'spatial_geometry_3d'));

        $physRes = $this->actingAs($physTeacher)->getJson('/api/elab/experiments?per_page=100')->assertOk();
        $this->assertCount(0, collect($physRes->json('data'))->where('simulation_type', 'spatial_geometry_3d'));

        // Student cannot open Mission 5 sub-experiment before assignment
        $m5 = LabExperiment::where('slug', 'math-2bac-espace-m5-scanner-spherique')->firstOrFail();
        $this->actingAs($student2Bac)->getJson("/api/eleve/elab/sandbox/{$m5->slug}")->assertStatus(403);

        // Math teacher assigns Mission 5 to 2ème Année Bac -> student unlocks it
        $this->actingAs($mathTeacher)->postJson('/api/enseignant/elab/assignments', [
            'experiment_id' => $m5->id,
            'class_id'      => $level2Bac->id,
            'title'         => 'TP 2BAC — Scanner Sphérique',
            'max_score'     => 20,
        ])->assertStatus(201);

        $this->actingAs($student2Bac)->getJson("/api/eleve/elab/sandbox/{$m5->slug}")->assertOk();
    }

    public function test_math_2bac_functions_analysis_seeder_is_idempotent_and_strictly_scoped_to_math_teacher(): void
    {
        $this->seed(MathFunctionsAnalysisElabSeeder::class);
        $this->seed(MathFunctionsAnalysisElabSeeder::class); // idempotent

        $seeded = LabExperiment::where('simulation_type', 'analysis_functions_3d')->get();
        $this->assertCount(6, $seeded);

        foreach ($seeded as $exp) {
            $this->assertEquals('math', $exp->subject);
            $this->assertTrue($exp->requires_assignment);
            $this->assertEquals('2ème Année Bac', $exp->target_level);
            $this->assertEquals('Les Fonctions', $exp->course_chapter);
        }

        $level2Bac = Degree::create(['name' => '2ème Année Bac', 'slug' => '2bac-math-fonctions']);
        $mathSubject = Subject::create(['name' => 'Mathématiques', 'code' => 'MATH']);
        $svtSubject = Subject::create(['name' => 'SVT', 'code' => 'SVT']);

        $mathTeacher = User::factory()->create(['role' => 'teacher', 'subject_id' => $mathSubject->id]);
        $mathTeacher->assignRole('teacher');

        $svtTeacher = User::factory()->create(['role' => 'teacher', 'subject_id' => $svtSubject->id]);
        $svtTeacher->assignRole('teacher');

        Timetable::create([
            'degree_id'   => $level2Bac->id,
            'subject_id'  => $mathSubject->id,
            'teacher_id'  => $mathTeacher->id,
            'day_of_week' => 3,
            'start_time'  => '08:00:00',
            'end_time'    => '10:00:00',
        ]);

        $student2Bac = User::factory()->create(['role' => 'student', 'degree_id' => $level2Bac->id]);
        $student2Bac->assignRole('student');

        // Math teacher sees all 6; SVT teacher sees 0
        $mathRes = $this->actingAs($mathTeacher)->getJson('/api/elab/experiments?per_page=100')->assertOk();
        $this->assertCount(6, collect($mathRes->json('data'))->where('simulation_type', 'analysis_functions_3d'));

        $svtRes = $this->actingAs($svtTeacher)->getJson('/api/elab/experiments?per_page=100')->assertOk();
        $this->assertCount(0, collect($svtRes->json('data'))->where('simulation_type', 'analysis_functions_3d'));

        // Student blocked before assignment, unlocked after Math teacher assigns Atelier 5
        $a5 = LabExperiment::where('slug', 'math-2bac-fonctions-a5-volume-revolution')->firstOrFail();
        $this->actingAs($student2Bac)->getJson("/api/eleve/elab/sandbox/{$a5->slug}")->assertStatus(403);

        $this->actingAs($mathTeacher)->postJson('/api/enseignant/elab/assignments', [
            'experiment_id' => $a5->id,
            'class_id'      => $level2Bac->id,
            'title'         => 'TP 2BAC — Volume de Révolution',
            'max_score'     => 20,
        ])->assertStatus(201);

        $this->actingAs($student2Bac)->getJson("/api/eleve/elab/sandbox/{$a5->slug}")->assertOk();
    }
}
