<?php

namespace Tests\Feature;

use App\Models\Degree;
use App\Models\StudentDeployment;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Hash;
use Spatie\Permission\Models\Role;
use Tests\TestCase;
use ZipArchive;

class StudentProjectDeploymentTest extends TestCase
{
    use RefreshDatabase;

    private User $csTeacher;
    private User $mathTeacher;
    private User $infoStudent;
    private User $nonInfoStudent;
    private string $tempSitesRoot;

    protected function setUp(): void
    {
        parent::setUp();

        foreach (['superadmin', 'admin', 'teacher', 'student', 'parent', 'boursier'] as $role) {
            Role::findOrCreate($role, 'web');
        }

        $this->tempSitesRoot = storage_path('framework/testing/student-sites-' . uniqid());
        config()->set('services.student_deploy.sites_root', $this->tempSitesRoot);
        config()->set('services.student_deploy.showcase_dir', $this->tempSitesRoot . DIRECTORY_SEPARATOR . 'showcase');
        config()->set('services.student_deploy.flask_driver', 'mock');
        config()->set('services.student_deploy.domain', 'takwa-projets.com');
        config()->set('services.student_deploy.scheme', 'https');

        $degree = Degree::firstOrCreate(['slug' => 'tronc-commun'], ['name' => 'Tronc Commun']);
        $infoSub = Subject::firstOrCreate(['code' => 'INFO'], ['name' => 'Informatique']);
        $mathSub = Subject::firstOrCreate(['code' => 'MATH'], ['name' => 'Mathématiques']);

        $this->csTeacher = new User();
        $this->csTeacher->forceFill([
            'firstname'               => 'Prof',
            'lastname'                => 'Info',
            'email'                   => 'prof.info@takwa.com',
            'password'                => Hash::make('Pass12345'),
            'role'                    => 'teacher',
            'subject_id'              => $infoSub->id,
            'has_informatique_access' => true,
            'is_approved'             => true,
            'approval_status'         => 'approved',
        ])->save();
        $this->csTeacher->syncRoleEverywhere('teacher');

        $this->mathTeacher = new User();
        $this->mathTeacher->forceFill([
            'firstname'               => 'Prof',
            'lastname'                => 'Maths',
            'email'                   => 'prof.maths@takwa.com',
            'password'                => Hash::make('Pass12345'),
            'role'                    => 'teacher',
            'subject_id'              => $mathSub->id,
            'has_informatique_access' => false,
            'is_approved'             => true,
            'approval_status'         => 'approved',
        ])->save();
        $this->mathTeacher->syncRoleEverywhere('teacher');

        $this->infoStudent = new User();
        $this->infoStudent->forceFill([
            'firstname'               => 'Youssef',
            'lastname'                => 'Alami',
            'email'                   => 'youssef.alami@takwa.com',
            'password'                => Hash::make('Pass12345'),
            'role'                    => 'student',
            'degree_id'               => $degree->id,
            'has_informatique_access' => true,
            'is_approved'             => true,
            'approval_status'         => 'approved',
        ])->save();
        $this->infoStudent->syncRoleEverywhere('student');

        $this->nonInfoStudent = new User();
        $this->nonInfoStudent->forceFill([
            'firstname'               => 'Other',
            'lastname'                => 'Student',
            'email'                   => 'other.student@takwa.com',
            'password'                => Hash::make('Pass12345'),
            'role'                    => 'student',
            'degree_id'               => $degree->id,
            'has_informatique_access' => false,
            'is_approved'             => true,
            'approval_status'         => 'approved',
        ])->save();
        $this->nonInfoStudent->syncRoleEverywhere('student');
    }

    protected function tearDown(): void
    {
        if (File::isDirectory($this->tempSitesRoot)) {
            File::deleteDirectory($this->tempSitesRoot);
        }
        $staging = storage_path('app/student-deployments/staging/' . $this->infoStudent->id);
        if (File::isDirectory($staging)) {
            File::deleteDirectory($staging);
        }
        parent::tearDown();
    }

    public function test_rbac_blocks_non_informatique_students_and_non_cs_teachers(): void
    {
        $this->actingAs($this->nonInfoStudent, 'sanctum')
            ->getJson('/api/student-projects/me')
            ->assertStatus(403);

        $this->actingAs($this->mathTeacher, 'sanctum')
            ->getJson('/api/teacher/student-projects')
            ->assertStatus(403);

        $this->actingAs($this->infoStudent, 'sanctum')
            ->getJson('/api/student-projects/me')
            ->assertOk()
            ->assertJsonPath('reserved_slug', 'youssef-alami')
            ->assertJsonPath('target_url', 'https://youssef-alami.takwa-projets.com');
    }

    public function test_static_web_deploy_requires_teacher_approval_before_going_live(): void
    {
        $deployRes = $this->actingAs($this->infoStudent, 'sanctum')
            ->postJson('/api/student-projects/deploy', [
                'title'        => 'Mon Portfolio',
                'description'  => 'Site vitrine HTML/CSS',
                'project_type' => 'static_web',
                'inline_files' => [
                    'index.html' => '<!doctype html><html><body><h1>Bonjour Takwa</h1></body></html>',
                    'style.css'  => 'body { color: navy; }',
                ],
            ]);

        $deployRes->assertCreated()
            ->assertJsonPath('data.slug', 'youssef-alami')
            ->assertJsonPath('data.status', 'pending_review')
            ->assertJsonPath('data.live_url', 'https://youssef-alami.takwa-projets.com');

        $deploymentId = $deployRes->json('data.id');

        // Not yet live & not in public showcase
        $this->assertFalse(File::exists($this->tempSitesRoot . '/youssef-alami/index.html'));
        $this->getJson('/api/public/student-projects')
            ->assertOk()
            ->assertJsonCount(0, 'data');

        // Teacher can preview staged site safely with sandbox CSP header
        $preview = $this->actingAs($this->csTeacher, 'sanctum')
            ->get("/api/teacher/student-projects/{$deploymentId}/preview/index.html");
        $preview->assertOk();
        $this->assertStringContainsString('Bonjour Takwa', $preview->getContent());
        $this->assertStringContainsString('sandbox', (string) $preview->headers->get('Content-Security-Policy'));

        // Teacher approves -> published live + showcase regenerated
        $this->actingAs($this->csTeacher, 'sanctum')
            ->postJson("/api/teacher/student-projects/{$deploymentId}/approve", [
                'review_feedback' => 'Excellent travail !',
            ])
            ->assertOk()
            ->assertJsonPath('data.status', 'published');

        $this->assertTrue(File::exists($this->tempSitesRoot . '/youssef-alami/index.html'));
        $this->assertTrue(File::exists($this->tempSitesRoot . '/showcase/index.html'));

        $this->getJson('/api/public/student-projects')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.live_url', 'https://youssef-alami.takwa-projets.com');

        // Redeploying updates version on the same single slug and awaits re-approval
        $this->actingAs($this->infoStudent, 'sanctum')
            ->postJson('/api/student-projects/deploy', [
                'title'        => 'Mon Portfolio v2',
                'project_type' => 'static_web',
                'inline_files' => [
                    'index.html' => '<!doctype html><html><body><h1>Version 2</h1></body></html>',
                ],
            ])
            ->assertOk()
            ->assertJsonPath('data.slug', 'youssef-alami')
            ->assertJsonPath('data.version', 2)
            ->assertJsonPath('data.status', 'pending_review');
    }

    public function test_security_blocks_php_dotfiles_and_dangerous_python_code(): void
    {
        // Blocks .php file inside static web project
        $this->actingAs($this->infoStudent, 'sanctum')
            ->postJson('/api/student-projects/deploy', [
                'title'        => 'Bad PHP',
                'project_type' => 'static_web',
                'inline_files' => [
                    'index.html' => '<h1>Hi</h1>',
                    'shell.php'  => '<?php system($_GET["c"]); ?>',
                ],
            ])
            ->assertStatus(422);

        // Blocks subprocess in Python Flask
        $this->actingAs($this->infoStudent, 'sanctum')
            ->postJson('/api/student-projects/deploy', [
                'title'        => 'Bad Flask',
                'project_type' => 'python_flask',
                'inline_files' => [
                    'app.py' => "import subprocess\nfrom flask import Flask\napp = Flask(__name__)\n",
                ],
            ])
            ->assertStatus(422);

        // Blocks unapproved package in requirements.txt
        $this->actingAs($this->infoStudent, 'sanctum')
            ->postJson('/api/student-projects/deploy', [
                'title'        => 'Bad Reqs',
                'project_type' => 'python_flask',
                'inline_files' => [
                    'app.py'           => "from flask import Flask\napp = Flask(__name__)\n",
                    'requirements.txt' => "flask\nparamiko\n",
                ],
            ])
            ->assertStatus(422);
    }

    public function test_python_flask_zip_deploy_approval_and_suspension(): void
    {
        $zipPath = storage_path('framework/testing/flask-demo-' . uniqid() . '.zip');
        $zip = new ZipArchive();
        $zip->open($zipPath, ZipArchive::CREATE | ZipArchive::OVERWRITE);
        $zip->addFromString('mon-flask/app.py', "from flask import Flask\napp = Flask(__name__)\n@app.route('/')\ndef home():\n    return 'Hello Flask'\n");
        $zip->addFromString('mon-flask/templates/index.html', '<h1>Flask App</h1>');
        $zip->addFromString('mon-flask/requirements.txt', "flask\ngunicorn\n");
        $zip->close();

        try {
            $uploaded = new UploadedFile($zipPath, 'mon-flask.zip', 'application/zip', null, true);

            $res = $this->actingAs($this->infoStudent, 'sanctum')
                ->post('/api/student-projects/deploy', [
                    'title'        => 'App Flask Calcul',
                    'project_type' => 'python_flask',
                    'archive'      => $uploaded,
                ], ['Accept' => 'application/json']);

            $res->assertCreated()
                ->assertJsonPath('data.project_type', 'python_flask')
                ->assertJsonPath('data.entry_file', 'app.py')
                ->assertJsonPath('data.status', 'pending_review');

            $id = $res->json('data.id');

            // Teacher approves -> allocates loopback port & marks running
            $approve = $this->actingAs($this->csTeacher, 'sanctum')
                ->postJson("/api/teacher/student-projects/{$id}/approve");

            $approve->assertOk()
                ->assertJsonPath('data.status', 'published')
                ->assertJsonPath('data.runtime_status', 'running');

            $port = $approve->json('data.assigned_port');
            $this->assertGreaterThanOrEqual(20001, $port);
            $this->assertLessThanOrEqual(20250, $port);

            // Teacher suspends -> removes live files & stops runtime
            $this->actingAs($this->csTeacher, 'sanctum')
                ->postJson("/api/teacher/student-projects/{$id}/suspend", [
                    'review_feedback' => 'Maintenance demandée',
                ])
                ->assertOk()
                ->assertJsonPath('data.status', 'suspended')
                ->assertJsonPath('data.runtime_status', 'stopped');

            $this->assertFalse(File::exists($this->tempSitesRoot . '/youssef-alami/app.py'));
        } finally {
            @unlink($zipPath);
        }
    }
}
