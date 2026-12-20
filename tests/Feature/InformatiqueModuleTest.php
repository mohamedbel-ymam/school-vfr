<?php

namespace Tests\Feature;

use App\Models\Degree;
use App\Models\InfoExercise;
use App\Models\InfoLesson;
use App\Models\Subject;
use App\Models\Timetable;
use App\Models\User;
use Database\Seeders\InfoLessonSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class InformatiqueModuleTest extends TestCase
{
    use RefreshDatabase;

    private Subject $infoSubject;
    private Subject $mathSubject;
    private Degree $infoClass;
    private Degree $nonInfoClass;
    private User $admin;
    private User $infoTeacher;
    private User $otherInfoTeacher;
    private User $mathTeacher;
    private User $infoStudent;
    private User $nonInfoStudent;
    private User $parent;

    protected function setUp(): void
    {
        parent::setUp();

        foreach (['superadmin', 'admin', 'teacher', 'student', 'parent', 'boursier'] as $role) {
            Role::findOrCreate($role);
        }

        $this->infoSubject = Subject::create(['name' => 'Informatique', 'code' => 'INFO']);
        $this->mathSubject = Subject::create(['name' => 'Mathématiques', 'code' => 'MATH']);

        $this->infoClass    = Degree::create(['name' => '1BAC Sciences Math', 'slug' => '1bac-sm-info-test']);
        $this->nonInfoClass = Degree::create(['name' => 'Lettres Modernes', 'slug' => 'lettres-no-info']);

        $this->admin = User::factory()->create(['role' => 'admin']);
        $this->admin->assignRole('admin');

        $this->infoTeacher = User::factory()->create(['role' => 'teacher', 'subject_id' => $this->infoSubject->id]);
        $this->infoTeacher->assignRole('teacher');

        $this->otherInfoTeacher = User::factory()->create(['role' => 'teacher', 'subject_id' => $this->infoSubject->id]);
        $this->otherInfoTeacher->assignRole('teacher');

        $this->mathTeacher = User::factory()->create(['role' => 'teacher', 'subject_id' => $this->mathSubject->id]);
        $this->mathTeacher->assignRole('teacher');

        // Enroll ONLY infoClass in Informatique via Timetable
        Timetable::create([
            'degree_id'   => $this->infoClass->id,
            'subject_id'  => $this->infoSubject->id,
            'teacher_id'  => $this->infoTeacher->id,
            'day_of_week' => 1,
            'start_time'  => '08:00:00',
            'end_time'    => '10:00:00',
        ]);

        // nonInfoClass only takes Math
        Timetable::create([
            'degree_id'   => $this->nonInfoClass->id,
            'subject_id'  => $this->mathSubject->id,
            'teacher_id'  => $this->mathTeacher->id,
            'day_of_week' => 2,
            'start_time'  => '10:00:00',
            'end_time'    => '12:00:00',
        ]);

        $this->parent = User::factory()->create(['role' => 'parent']);
        $this->parent->assignRole('parent');

        $this->infoStudent = User::factory()->create([
            'role'                    => 'student',
            'degree_id'               => $this->infoClass->id,
            'student_parent_id'       => $this->parent->id,
            'is_approved'             => true,
            'has_informatique_access' => true,
        ]);
        $this->infoStudent->assignRole('student');

        $this->nonInfoStudent = User::factory()->create([
            'role'                    => 'student',
            'degree_id'               => $this->infoClass->id, // Even same class: must be blocked without has_informatique_access!
            'is_approved'             => true,
            'has_informatique_access' => false,
        ]);
        $this->nonInfoStudent->assignRole('student');
    }

    public function test_seeder_creates_three_french_starter_lessons_and_exercises_idempotently(): void
    {
        $this->seed(InfoLessonSeeder::class);
        $this->seed(InfoLessonSeeder::class);

        $this->assertEquals(3, InfoLesson::count());
        $this->assertEquals(3, InfoExercise::count());
        $this->assertDatabaseHas('info_lessons', ['slug' => 'python-bases-et-boucles', 'language' => 'python']);
        $this->assertDatabaseHas('info_lessons', ['slug' => 'html5-structure-semantique', 'language' => 'html']);
        $this->assertDatabaseHas('info_lessons', ['slug' => 'css-flexbox-et-grid', 'language' => 'html_css']);
    }

    public function test_strict_access_isolation_blocks_other_teachers_non_info_students_and_parents(): void
    {
        $this->seed(InfoLessonSeeder::class);
        $exercise = InfoExercise::firstOrFail();

        // 1. Math teacher has ZERO access
        $this->actingAs($this->mathTeacher)->getJson('/api/informatique/access')->assertJson(['allowed' => false]);
        $this->actingAs($this->mathTeacher)->getJson('/api/informatique/lessons')->assertStatus(403);
        $this->actingAs($this->mathTeacher)->postJson('/api/informatique/lessons', [])->assertStatus(403);

        // 2. Parent has ZERO access
        $this->actingAs($this->parent)->getJson('/api/informatique/access')->assertJson(['allowed' => false]);
        $this->actingAs($this->parent)->getJson('/api/informatique/lessons')->assertStatus(403);

        // 3. Student NOT in an Informatique class has ZERO access
        $this->actingAs($this->nonInfoStudent)->getJson('/api/informatique/access')->assertJson(['allowed' => false]);
        $this->actingAs($this->nonInfoStudent)->getJson('/api/informatique/lessons')->assertStatus(403);
        $this->actingAs($this->nonInfoStudent)->postJson("/api/informatique/exercises/{$exercise->id}/submit", [
            'submitted_code' => ['python' => 'print(1)'],
        ])->assertStatus(403);

        // 4. Admin has STRICT READ-ONLY oversight (GET allowed, POST/PUT/DELETE blocked 403)
        $this->actingAs($this->admin)
            ->getJson('/api/informatique/access')
            ->assertJson(['allowed' => true, 'role' => 'admin_readonly', 'read_only' => true]);

        $this->actingAs($this->admin)->getJson('/api/informatique/lessons')->assertStatus(200);
        $this->actingAs($this->admin)->getJson('/api/informatique/classes')->assertStatus(200);
        $this->actingAs($this->admin)->postJson('/api/informatique/lessons', [
            'title'            => 'Admin Cannot Create',
            'language'         => 'python',
            'documentation_md' => '# Test',
            'tutorial_steps'   => [],
        ])->assertStatus(403);
    }

    public function test_full_informatique_teacher_create_student_submit_and_teacher_grade_workflow(): void
    {
        // 1. Informatique teacher creates a Python lesson
        $lessonRes = $this->actingAs($this->infoTeacher)->postJson('/api/informatique/lessons', [
            'class_id'         => $this->infoClass->id,
            'language'         => 'python',
            'title'            => 'Fonctions & Récursivité en Python',
            'documentation_md' => "# Les fonctions\nUtilisez `def` pour définir une fonction.",
            'tutorial_steps'   => [
                [
                    'title'        => 'Étape 1 : Ma première fonction',
                    'explanation'  => 'Définissez une fonction carre(x).',
                    'starter_code' => ['python' => "def carre(x):\n    return x * x\nprint(carre(5))\n"],
                ],
            ],
            'is_published'     => true,
        ])->assertStatus(201);

        $lessonId = $lessonRes->json('data.id');

        // 2. Teacher adds an exercise with starter code & automated tests
        $exRes = $this->actingAs($this->infoTeacher)->postJson("/api/informatique/lessons/{$lessonId}/exercises", [
            'title'           => 'Factorielle de 5',
            'instructions_md' => 'Calculez `5!` et affichez `120`.',
            'starter_code'    => ['python' => "res = 1\n# Complétez\nprint(res)\n"],
            'expected_output_or_tests' => [
                ['label' => 'Affiche 120', 'type' => 'stdout_contains', 'value' => '120'],
            ],
            'points'          => 20,
        ])->assertStatus(201);

        $exerciseId = $exRes->json('data.id');

        // 3. Enrolled Informatique student views lesson & submits code (cannot hit teacher routes -> 403)
        $this->actingAs($this->infoStudent)->postJson('/api/informatique/lessons', [])->assertStatus(403);

        $this->actingAs($this->infoStudent)
            ->getJson("/api/informatique/lessons/{$lessonId}")
            ->assertStatus(200)
            ->assertJsonPath('data.title', 'Fonctions & Récursivité en Python');

        $subRes = $this->actingAs($this->infoStudent)->postJson("/api/informatique/exercises/{$exerciseId}/submit", [
            'submitted_code' => ['python' => "res = 1\nfor i in range(1, 6):\n    res *= i\nprint(res)\n"],
            'passed_tests'   => true,
        ])->assertStatus(200)
          ->assertJsonPath('data.passed_tests', true);

        $submissionId = $subRes->json('data.id');

        // 4. Another Informatique teacher CANNOT view submissions, edit lesson, or grade -> 403
        $this->actingAs($this->otherInfoTeacher)->getJson("/api/informatique/exercises/{$exerciseId}/submissions")->assertStatus(403);
        $this->actingAs($this->otherInfoTeacher)->putJson("/api/informatique/lessons/{$lessonId}", ['title' => 'Hijack'])->assertStatus(403);
        $this->actingAs($this->otherInfoTeacher)->postJson("/api/informatique/submissions/{$submissionId}/grade", [
            'score' => 10,
        ])->assertStatus(403);

        // 5. Admin can view submissions (read-only) but CANNOT grade -> 403
        $this->actingAs($this->admin)->getJson("/api/informatique/exercises/{$exerciseId}/submissions")->assertStatus(200);
        $this->actingAs($this->admin)->postJson("/api/informatique/submissions/{$submissionId}/grade", [
            'score' => 18,
        ])->assertStatus(403);

        // 6. Owning Informatique teacher lists submissions & grades student
        $this->actingAs($this->infoTeacher)
            ->getJson("/api/informatique/exercises/{$exerciseId}/submissions")
            ->assertStatus(200)
            ->assertJsonCount(1, 'data');

        $this->actingAs($this->infoTeacher)
            ->postJson("/api/informatique/submissions/{$submissionId}/grade", [
                'score'            => 19.5,
                'teacher_feedback' => 'Algorithme propre et tests validés.',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.score', 19.5);

        // 7. Student cannot resubmit once graded -> 409
        $this->actingAs($this->infoStudent)->postJson("/api/informatique/exercises/{$exerciseId}/submit", [
            'submitted_code' => ['python' => 'print(120)'],
            'passed_tests'   => true,
        ])->assertStatus(409);
    }

    public function test_unified_informatique_access_blocks_other_teachers_on_academy_exposes_me_flag_and_supports_toggles(): void
    {
        // 1. `/api/me` exposes `can_access_informatique` accurately for every role
        $this->actingAs($this->admin)->getJson('/api/me')
            ->assertOk()
            ->assertJsonPath('data.can_access_informatique', true);

        $this->actingAs($this->infoTeacher)->getJson('/api/me')
            ->assertOk()
            ->assertJsonPath('data.can_access_informatique', true);

        $this->actingAs($this->infoStudent)->getJson('/api/me')
            ->assertOk()
            ->assertJsonPath('data.can_access_informatique', true);

        $this->actingAs($this->mathTeacher)->getJson('/api/me')
            ->assertOk()
            ->assertJsonPath('data.can_access_informatique', false);

        $this->actingAs($this->nonInfoStudent)->getJson('/api/me')
            ->assertOk()
            ->assertJsonPath('data.can_access_informatique', false);

        $this->actingAs($this->parent)->getJson('/api/me')
            ->assertOk()
            ->assertJsonPath('data.can_access_informatique', false);

        // 2. Math teacher is strictly blocked (403) from ALL Academy teacher routes & help toggles
        $this->actingAs($this->mathTeacher)->getJson('/api/academy/teacher/context')->assertStatus(403);
        $this->actingAs($this->mathTeacher)->getJson('/api/academy/teacher/tracks')->assertStatus(403);
        $this->actingAs($this->mathTeacher)->postJson('/api/academy/help-access/toggle', [
            'scope_type' => 'degree',
            'target_id'  => $this->infoClass->id,
            'is_open'    => true,
        ])->assertStatus(403);
        $this->actingAs($this->mathTeacher)->getJson('/api/informatique/access/manage')->assertStatus(403);

        // Info teacher & Admin CAN access Academy teacher routes
        $this->actingAs($this->infoTeacher)->getJson('/api/academy/teacher/context')->assertOk();
        $this->actingAs($this->admin)->getJson('/api/academy/teacher/context')->assertOk();

        // 3. Non-info student is blocked on BOTH Espace Informatique and Académie Pratique
        $this->actingAs($this->nonInfoStudent)->getJson('/api/informatique/lessons')->assertStatus(403);
        $this->actingAs($this->nonInfoStudent)->getJson('/api/academy/student/tracks')->assertStatus(403);

        // 4. Info teacher toggles `has_informatique_access = true` on nonInfoStudent -> unlocks BOTH modules
        $this->actingAs($this->infoTeacher)
            ->patchJson("/api/informatique/access/users/{$this->nonInfoStudent->id}", [
                'has_informatique_access' => true,
            ])
            ->assertOk()
            ->assertJsonPath('data.can_access_informatique', true);

        $this->actingAs($this->nonInfoStudent->fresh())->getJson('/api/informatique/lessons')->assertOk();
        $this->actingAs($this->nonInfoStudent->fresh())->getJson('/api/academy/student/tracks')->assertOk();
        $this->actingAs($this->nonInfoStudent->fresh())->getJson('/api/me')
            ->assertJsonPath('data.can_access_informatique', true);

        // 5. Group-level toggle revokes access for all students in a group in 1 click
        $group = \App\Models\Group::create([
            'degree_id'    => $this->infoClass->id,
            'name'         => 'Info Groupe Toggle',
            'slug'         => 'info-groupe-toggle',
            'max_capacity' => 12,
        ]);
        $this->nonInfoStudent->forceFill(['group_id' => $group->id])->save();
        $group->students()->attach($this->nonInfoStudent->id, ['role' => 'student']);

        $this->actingAs($this->admin)
            ->patchJson("/api/informatique/access/groups/{$group->id}", [
                'has_informatique_access' => false,
            ])
            ->assertOk()
            ->assertJsonPath('data.updated_count', 1);

        $this->actingAs($this->nonInfoStudent->fresh())->getJson('/api/informatique/lessons')->assertStatus(403);
        $this->actingAs($this->nonInfoStudent->fresh())->getJson('/api/academy/student/tracks')->assertStatus(403);
    }
}
