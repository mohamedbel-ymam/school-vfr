<?php

namespace Tests\Feature;

use App\Models\InformatiqueLanguage;
use App\Models\Subject;
use App\Models\User;
use Database\Seeders\InformatiqueLanguagesSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class InformatiqueLanguagesTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;
    private User $infoTeacher;
    private User $mathTeacher;
    private User $infoStudent;
    private User $regularStudent;

    protected function setUp(): void
    {
        parent::setUp();

        foreach (['superadmin', 'admin', 'teacher', 'student', 'parent'] as $role) {
            Role::findOrCreate($role);
        }

        $infoSubject = Subject::create(['name' => 'Informatique', 'code' => 'INFO']);
        $mathSubject = Subject::create(['name' => 'Mathématiques', 'code' => 'MATH']);

        $this->admin = User::factory()->create(['role' => 'admin']);
        $this->admin->assignRole('admin');

        $this->infoTeacher = User::factory()->create([
            'role'                    => 'teacher',
            'subject_id'              => $infoSubject->id,
            'has_informatique_access' => true,
        ]);
        $this->infoTeacher->assignRole('teacher');

        $this->mathTeacher = User::factory()->create([
            'role'                    => 'teacher',
            'subject_id'              => $mathSubject->id,
            'has_informatique_access' => false,
        ]);
        $this->mathTeacher->assignRole('teacher');

        $this->infoStudent = User::factory()->create([
            'role'                    => 'student',
            'is_approved'             => true,
            'has_informatique_access' => true,
        ]);
        $this->infoStudent->assignRole('student');

        $this->regularStudent = User::factory()->create([
            'role'                    => 'student',
            'is_approved'             => true,
            'has_informatique_access' => false,
        ]);
        $this->regularStudent->assignRole('student');
    }

    public function test_seeder_populates_html_css_python_idempotently(): void
    {
        $this->seed(InformatiqueLanguagesSeeder::class);
        $this->seed(InformatiqueLanguagesSeeder::class);

        $this->assertDatabaseCount('informatique_languages', 3);
        $this->assertDatabaseHas('informatique_languages', ['slug' => 'html', 'execution_mode' => 'browser_preview', 'is_active' => true]);
        $this->assertDatabaseHas('informatique_languages', ['slug' => 'css', 'execution_mode' => 'browser_preview', 'is_active' => true]);
        $this->assertDatabaseHas('informatique_languages', ['slug' => 'python', 'execution_mode' => 'piston_api', 'piston_runtime' => 'python', 'is_active' => true]);
    }

    public function test_teacher_crud_toggle_and_student_active_only_visibility(): void
    {
        $this->seed(InformatiqueLanguagesSeeder::class);

        // Unauthorized users get 403
        $this->actingAs($this->mathTeacher)->getJson('/api/informatique/languages')->assertStatus(403);
        $this->actingAs($this->regularStudent)->getJson('/api/informatique/languages')->assertStatus(403);
        $this->actingAs($this->infoStudent)->postJson('/api/informatique/languages', [
            'name' => 'Rust',
        ])->assertStatus(403);

        // Info teacher adds active C language + inactive SQL language
        $cRes = $this->actingAs($this->infoTeacher)->postJson('/api/informatique/languages', [
            'name'           => 'C',
            'slug'           => 'c',
            'editor_mode'    => 'cpp',
            'file_extension' => '.c',
            'starter_code'   => "#include <stdio.h>\nint main(){return 0;}",
            'execution_mode' => 'piston_api',
            'piston_runtime' => 'c',
            'is_active'      => true,
        ])->assertStatus(201);

        $sqlRes = $this->actingAs($this->infoTeacher)->postJson('/api/informatique/languages', [
            'name'           => 'SQL',
            'slug'           => 'sql',
            'editor_mode'    => 'sql',
            'file_extension' => '.sql',
            'starter_code'   => 'SELECT * FROM eleves;',
            'execution_mode' => 'editor_only',
            'is_active'      => false,
        ])->assertStatus(201);

        $sqlId = $sqlRes->json('data.id');

        // Teacher sees all 5 languages (including inactive SQL)
        $this->actingAs($this->infoTeacher)
            ->getJson('/api/informatique/languages')
            ->assertOk()
            ->assertJsonCount(5, 'data');

        // Student sees ONLY the 4 active languages (SQL hidden!)
        $this->actingAs($this->infoStudent)
            ->getJson('/api/informatique/languages')
            ->assertOk()
            ->assertJsonCount(4, 'data')
            ->assertJsonMissing(['slug' => 'sql']);

        // Admin toggles SQL to active in 1 click -> immediately visible to student
        $this->actingAs($this->admin)
            ->patchJson("/api/informatique/languages/{$sqlId}/toggle", ['is_active' => true])
            ->assertOk()
            ->assertJsonPath('data.is_active', true);

        $this->actingAs($this->infoStudent)
            ->getJson('/api/informatique/languages')
            ->assertOk()
            ->assertJsonCount(5, 'data');

        // Teacher updates and deletes C
        $cId = $cRes->json('data.id');
        $this->actingAs($this->infoTeacher)
            ->putJson("/api/informatique/languages/{$cId}", ['name' => 'Langage C (GCC)'])
            ->assertOk()
            ->assertJsonPath('data.name', 'Langage C (GCC)');

        $this->actingAs($this->infoTeacher)
            ->deleteJson("/api/informatique/languages/{$cId}")
            ->assertOk();

        $this->assertDatabaseMissing('informatique_languages', ['id' => $cId]);
    }

    public function test_piston_execute_proxy_runs_compiled_code_and_blocks_invalid_modes(): void
    {
        $this->seed(InformatiqueLanguagesSeeder::class);

        InformatiqueLanguage::create([
            'name'           => 'C',
            'slug'           => 'c',
            'editor_mode'    => 'cpp',
            'file_extension' => '.c',
            'starter_code'   => '#include <stdio.h>',
            'execution_mode' => InformatiqueLanguage::EXEC_PISTON_API,
            'piston_runtime' => 'c',
            'is_active'      => true,
            'order_index'    => 4,
        ]);

        InformatiqueLanguage::create([
            'name'           => 'SQL',
            'slug'           => 'sql',
            'editor_mode'    => 'sql',
            'file_extension' => '.sql',
            'execution_mode' => InformatiqueLanguage::EXEC_EDITOR_ONLY,
            'is_active'      => true,
            'order_index'    => 5,
        ]);

        InformatiqueLanguage::create([
            'name'           => 'Java',
            'slug'           => 'java',
            'editor_mode'    => 'java',
            'file_extension' => '.java',
            'execution_mode' => InformatiqueLanguage::EXEC_PISTON_API,
            'piston_runtime' => 'java',
            'is_active'      => false,
            'order_index'    => 6,
        ]);

        Http::fake([
            '*/execute' => Http::response([
                'language' => 'c',
                'version'  => '10.2.0',
                'compile'  => ['stdout' => '', 'stderr' => '', 'code' => 0],
                'run'      => [
                    'stdout' => "Bonjour C!\n",
                    'stderr' => '',
                    'code'   => 0,
                    'signal' => null,
                ],
            ], 200),
        ]);

        // 1. Authorized student runs C code through Piston proxy
        $this->actingAs($this->infoStudent)
            ->postJson('/api/informatique/execute', [
                'language_slug' => 'c',
                'code'          => '#include <stdio.h> int main(){printf("Bonjour C!\n");}',
            ])
            ->assertOk()
            ->assertJsonPath('data.stdout', "Bonjour C!\n")
            ->assertJsonPath('data.exit_code', 0)
            ->assertJsonPath('data.runtime', 'c');

        Http::assertSent(function ($request) {
            return $request['language'] === 'c'
                && ($request['files'][0]['name'] ?? '') === 'main.c';
        });

        // 2. editor_only language rejected with 422
        $this->actingAs($this->infoStudent)
            ->postJson('/api/informatique/execute', [
                'language_slug' => 'sql',
                'code'          => 'SELECT 1;',
            ])
            ->assertStatus(422);

        // 3. Disabled language blocked for students with 403
        $this->actingAs($this->infoStudent)
            ->postJson('/api/informatique/execute', [
                'language_slug' => 'java',
                'code'          => 'class Main {}',
            ])
            ->assertStatus(403);

        // 4. Non-info student & Math teacher blocked with 403
        $this->actingAs($this->regularStudent)
            ->postJson('/api/informatique/execute', [
                'language_slug' => 'c',
                'code'          => 'int main(){}',
            ])
            ->assertStatus(403);

        $this->actingAs($this->mathTeacher)
            ->postJson('/api/informatique/execute', [
                'language_slug' => 'c',
                'code'          => 'int main(){}',
            ])
            ->assertStatus(403);
    }
}
