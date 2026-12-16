<?php

namespace Tests\Feature;

use App\Models\AttendanceRecord;
use App\Models\AttendanceSession;
use App\Models\AttendanceStat;
use App\Models\Degree;
use App\Models\Grade;
use App\Models\StudentRating;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class SmartScanTest extends TestCase
{
    use RefreshDatabase;

    protected Degree $degree;
    protected Subject $subject;
    protected User $admin;
    protected User $teacher;
    protected User $parent;
    protected User $studentA;
    protected User $studentB;

    protected function setUp(): void
    {
        parent::setUp();

        foreach (['admin', 'superadmin', 'teacher', 'student', 'parent'] as $r) {
            Role::firstOrCreate(['name' => $r, 'guard_name' => 'web']);
        }

        $this->degree  = Degree::firstOrCreate(['slug' => 'tronc-commun'], ['name' => 'Tronc Commun']);
        $this->subject = Subject::create(['name' => 'Mathématiques']);

        $this->admin = User::factory()->create([
            'firstname' => 'Admin',
            'lastname'  => 'Takwa',
            'email'     => 'admin.scan@takwa.com',
        ]);
        $this->admin->syncRoleEverywhere('admin');

        $this->teacher = User::factory()->create([
            'firstname'  => 'Karim',
            'lastname'   => 'Mansouri',
            'email'      => 'prof.maths@takwa.com',
            'subject_id' => $this->subject->id,
        ]);
        $this->teacher->syncRoleEverywhere('teacher');

        $this->parent = User::factory()->create([
            'firstname' => 'Hassan',
            'lastname'  => 'El Amrani',
            'email'     => 'parent.amrani@takwa.com',
        ]);
        $this->parent->syncRoleEverywhere('parent');

        $this->studentA = User::factory()->create([
            'firstname'         => 'Youssef',
            'lastname'          => 'El Amrani',
            'email'             => 'youssef.amrani@takwa.com',
            'degree_id'         => $this->degree->id,
            'student_parent_id' => $this->parent->id,
        ]);
        $this->studentA->syncRoleEverywhere('student');

        $this->studentB = User::factory()->create([
            'firstname' => 'Salma',
            'lastname'  => 'Bennani',
            'email'     => 'salma.bennani@takwa.com',
            'degree_id' => $this->degree->id,
        ]);
        $this->studentB->syncRoleEverywhere('student');

        config()->set('services.smart_scan.driver', 'gemini');
        config()->set('services.smart_scan.gemini.api_key', 'test-fake-gemini-key');
        config()->set('services.smart_scan.gemini.model', 'gemini-2.5-flash');
    }

    public function test_non_admin_cannot_access_smart_scan_endpoints(): void
    {
        $this->actingAs($this->teacher)
            ->getJson('/api/admin/smart-scan/context')
            ->assertStatus(403);

        $this->actingAs($this->studentA)
            ->getJson('/api/admin/smart-scan/context')
            ->assertStatus(403);

        $this->actingAs($this->parent)
            ->getJson('/api/admin/smart-scan/context')
            ->assertStatus(403);
    }

    public function test_analyze_grades_with_gemini_performs_fuzzy_matching_and_writes_nothing_to_db(): void
    {
        $geminiJson = json_encode([
            'document_meta' => [
                'detected_class'     => 'Tronc Commun',
                'detected_exam_type' => 'Devoir',
                'detected_title'     => 'DS 1',
                'detected_date'      => '2026-10-15',
                'detected_max_score' => 20,
            ],
            'rows' => [
                [
                    'row_index' => 1,
                    'raw_name'  => 'Youssef El Amrani', // exact match (reversed order vs lastname firstname)
                    'raw_score' => '17,5',
                    'score'     => 17.5,
                    'comment'   => 'Excellent',
                    'uncertain' => false,
                ],
                [
                    'row_index' => 2,
                    'raw_name'  => 'Bennany Salma', // 1-char typo => high/medium fuzzy match
                    'raw_score' => '14?',
                    'score'     => 14,
                    'uncertain' => true,
                    'reason'    => 'Rature sur le 4',
                ],
                [
                    'row_index' => 3,
                    'raw_name'  => 'Inconnu Illisible', // low confidence => unmatched (null)
                    'raw_score' => '11',
                    'score'     => 11,
                    'uncertain' => true,
                    'reason'    => 'Nom illisible',
                ],
            ],
            'warnings' => [],
        ]);

        Http::fake([
            '*generativelanguage.googleapis.com*' => Http::response([
                'candidates' => [
                    [
                        'content' => [
                            'parts' => [
                                ['text' => $geminiJson],
                            ],
                        ],
                    ],
                ],
            ], 200),
        ]);

        $fakeImage = UploadedFile::fake()->image('grades.jpg', 800, 1000);

        $res = $this->actingAs($this->admin)->postJson('/api/admin/smart-scan/analyze', [
            'document_type' => 'grades',
            'file'          => $fakeImage,
            'degree_id'     => $this->degree->id,
            'subject_id'    => $this->subject->id,
            'term'          => 'S1',
            'max_score'     => 20,
        ]);

        $res->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.document_type', 'grades')
            ->assertJsonPath('data.provider', 'gemini')
            ->assertJsonPath('data.rows.0.matched_student_id', $this->studentA->id)
            ->assertJsonPath('data.rows.0.match_confidence', 'high')
            ->assertJsonPath('data.rows.1.matched_student_id', $this->studentB->id)
            ->assertJsonPath('data.rows.2.matched_student_id', null)
            ->assertJsonPath('data.rows.2.match_confidence', 'low');

        // CRITICAL: Zero DB writes after scan!
        $this->assertDatabaseCount('grades', 0);
        $this->assertDatabaseCount('attendance_records', 0);
        $this->assertDatabaseCount('student_ratings', 0);
    }

    public function test_analyze_accepts_pdf_upload(): void
    {
        $geminiJson = json_encode([
            'rows' => [
                [
                    'row_index' => 1,
                    'raw_name'  => 'El Amrani Youssef',
                    'stars'     => 5,
                    'comment'   => 'Très impliqué',
                    'uncertain' => false,
                ],
            ],
        ]);

        Http::fake([
            '*generativelanguage.googleapis.com*' => Http::response([
                'candidates' => [
                    ['content' => ['parts' => [['text' => $geminiJson]]]],
                ],
            ], 200),
        ]);

        $fakePdf = UploadedFile::fake()->createWithContent(
            'eval.pdf',
            "%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF"
        );

        $this->actingAs($this->admin)->postJson('/api/admin/smart-scan/analyze', [
            'document_type' => 'evaluations',
            'file'          => $fakePdf,
            'degree_id'     => $this->degree->id,
            'rater_role'    => 'teacher',
            'teacher_id'    => $this->teacher->id,
            'term'          => 'S1',
        ])->assertOk()
            ->assertJsonPath('data.rows.0.matched_student_id', $this->studentA->id)
            ->assertJsonPath('data.rows.0.stars', 5);
    }

    public function test_commit_grades_creates_and_replaces_same_sheet_same_date_atomically(): void
    {
        $payload = [
            'degree_id'  => $this->degree->id,
            'subject_id' => $this->subject->id,
            'teacher_id' => $this->teacher->id,
            'term'       => 'S1',
            'exam_type'  => 'Devoir',
            'title'      => 'DS 1',
            'max_score'  => 20,
            'graded_at'  => '2026-10-15',
            'rows'       => [
                ['student_id' => $this->studentA->id, 'score' => 16.5, 'comment' => 'Bien'],
                ['student_id' => $this->studentB->id, 'score' => 13.0, 'comment' => 'Moyen'],
            ],
        ];

        // First commit -> creates 2
        $this->actingAs($this->admin)
            ->postJson('/api/admin/smart-scan/commit/grades', $payload)
            ->assertOk()
            ->assertJsonPath('stats.created', 2)
            ->assertJsonPath('stats.updated', 0);

        $this->assertDatabaseCount('grades', 2);

        // Second commit same sheet & same date -> replaces both cleanly
        $payload['rows'][0]['score'] = 18.0;
        $payload['rows'][1]['score'] = 14.5;

        $this->actingAs($this->admin)
            ->postJson('/api/admin/smart-scan/commit/grades', $payload)
            ->assertOk()
            ->assertJsonPath('stats.created', 0)
            ->assertJsonPath('stats.updated', 2);

        $this->assertDatabaseCount('grades', 2);
        $this->assertEquals(18.0, (float) Grade::where('student_id', $this->studentA->id)->first()->score);

        // Transaction rollback check when one row has invalid score > max_score
        $badPayload = $payload;
        $badPayload['graded_at'] = '2026-11-20';
        $badPayload['rows'] = [
            ['student_id' => $this->studentA->id, 'score' => 15.0],
            ['student_id' => $this->studentB->id, 'score' => 25.0], // exceeds max_score 20
        ];

        $this->actingAs($this->admin)
            ->postJson('/api/admin/smart-scan/commit/grades', $badPayload)
            ->assertStatus(422);

        // Neither row from badPayload should have been saved (full rollback)
        $this->assertDatabaseCount('grades', 2);
    }

    public function test_commit_absences_upserts_records_and_syncs_stats(): void
    {
        $session = AttendanceSession::create([
            'degree_id'    => $this->degree->id,
            'subject_id'   => $this->subject->id,
            'teacher_id'   => $this->teacher->id,
            'session_date' => '2026-10-12',
            'start_time'   => '08:30:00',
            'end_time'     => '10:00:00',
            'week_number'  => 42,
            'year'         => 2026,
            'status'       => 'completed',
        ]);

        // Commit 1 existing session + 1 virtual session
        $this->actingAs($this->admin)
            ->postJson('/api/admin/smart-scan/commit/absences', [
                'degree_id'   => $this->degree->id,
                'week_number' => 42,
                'year'        => 2026,
                'records'     => [
                    [
                        'student_id' => $this->studentA->id,
                        'session_id' => $session->id,
                        'status'     => 'absent',
                    ],
                    [
                        'student_id'   => $this->studentA->id,
                        'session_date' => '2026-10-13',
                        'start_time'   => '10:30',
                        'subject_id'   => $this->subject->id,
                        'status'       => 'present',
                    ],
                ],
            ])
            ->assertOk()
            ->assertJsonPath('stats.saved_count', 2)
            ->assertJsonPath('stats.students_count', 1);

        $this->assertDatabaseCount('attendance_records', 2);

        $stat = AttendanceStat::where('student_id', $this->studentA->id)
            ->where('scope', 'overall')
            ->first();
        $this->assertNotNull($stat);
        $this->assertSame(1, (int) $stat->absences);
        $this->assertSame(1, (int) $stat->presences);

        // Re-scan same session replacing 'absent' with 'absence_justifiee'
        $this->actingAs($this->admin)
            ->postJson('/api/admin/smart-scan/commit/absences', [
                'degree_id'   => $this->degree->id,
                'week_number' => 42,
                'year'        => 2026,
                'records'     => [
                    [
                        'student_id' => $this->studentA->id,
                        'session_id' => $session->id,
                        'status'     => 'absence_justifiee',
                    ],
                ],
            ])
            ->assertOk();

        $this->assertDatabaseCount('attendance_records', 2);
        $this->assertSame(
            'absence_justifiee',
            AttendanceRecord::where('attendance_session_id', $session->id)
                ->where('student_id', $this->studentA->id)
                ->value('status')
        );

        $stat->refresh();
        $this->assertSame(0, (int) $stat->absences);
        $this->assertSame(1, (int) $stat->justified_absences);
    }

    public function test_commit_evaluations_attributed_to_teacher_are_visible_to_student_and_parent(): void
    {
        $payload = [
            'degree_id'  => $this->degree->id,
            'rater_role' => 'teacher',
            'teacher_id' => $this->teacher->id,
            'term'       => 'S1',
            'rated_at'   => '2026-10-18',
            'rows'       => [
                [
                    'student_id' => $this->studentA->id,
                    'stars'      => 5,
                    'comment'    => 'Élève remarquable en mathématiques.',
                ],
            ],
        ];

        $this->actingAs($this->admin)
            ->postJson('/api/admin/smart-scan/commit/evaluations', $payload)
            ->assertOk()
            ->assertJsonPath('stats.created', 1)
            ->assertJsonPath('stats.rater_id', $this->teacher->id)
            ->assertJsonPath('stats.rater_role', 'teacher');

        // Re-commit same period & teacher => replaces cleanly
        $payload['rows'][0]['stars']   = 4;
        $payload['rows'][0]['comment'] = 'Très bon travail, continuez ainsi.';

        $this->actingAs($this->admin)
            ->postJson('/api/admin/smart-scan/commit/evaluations', $payload)
            ->assertOk()
            ->assertJsonPath('stats.created', 0)
            ->assertJsonPath('stats.updated', 1);

        $this->assertDatabaseCount('student_ratings', 1);

        // 1. Visible in Student profile (/api/eleve/ratings)
        $this->actingAs($this->studentA)
            ->getJson('/api/eleve/ratings?term=S1')
            ->assertOk()
            ->assertJsonPath('details.0.stars', 4)
            ->assertJsonPath('details.0.comment', 'Très bon travail, continuez ainsi.')
            ->assertJsonPath('details.0.rater_name', 'Karim Mansouri')
            ->assertJsonPath('details.0.subject_name', 'Mathématiques');

        // 2. Visible in Parent ratings API (/api/parent/children/{child}/ratings)
        $this->actingAs($this->parent)
            ->getJson("/api/parent/children/{$this->studentA->id}/ratings?term=S1")
            ->assertOk()
            ->assertJsonPath('details.0.stars', 4)
            ->assertJsonPath('details.0.comment', 'Très bon travail, continuez ainsi.')
            ->assertJsonPath('details.0.rater_name', 'Karim Mansouri')
            ->assertJsonPath('details.0.subject_name', 'Mathématiques');

        // 3. Visible in Parent Dashboard summary (/api/parent/dashboard/summary)
        $this->actingAs($this->parent)
            ->getJson("/api/parent/dashboard/summary?child_id={$this->studentA->id}")
            ->assertOk()
            ->assertJsonPath('data.feedback.0.stars', 4)
            ->assertJsonPath('data.feedback.0.comment', 'Très bon travail, continuez ainsi.')
            ->assertJsonPath('data.feedback.0.author', 'Karim Mansouri')
            ->assertJsonPath('data.feedback.0.source', 'Prof · Mathématiques');
    }
}
