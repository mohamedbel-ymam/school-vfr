<?php

namespace Tests\Feature;

use App\Models\AttendanceRecord;
use App\Models\AttendanceSession;
use App\Models\Degree;
use App\Models\Grade;
use App\Models\Homework;
use App\Models\LabAssignment;
use App\Models\LabExperiment;
use App\Models\LabSubmission;
use App\Models\StudentRating;
use App\Models\Subject;
use App\Models\Timetable;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class DashboardSummaryTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        foreach (['superadmin', 'admin', 'teacher', 'student', 'parent', 'boursier'] as $r) {
            Role::findOrCreate($r);
        }
    }

    public function test_dashboard_summary_endpoints_enforce_strict_role_boundaries(): void
    {
        $student = User::factory()->create(['role' => 'student']);
        $student->assignRole('student');

        $teacher = User::factory()->create(['role' => 'teacher']);
        $teacher->assignRole('teacher');

        $parent = User::factory()->create(['role' => 'parent']);
        $parent->assignRole('parent');

        // Unauthenticated -> 401
        $this->getJson('/api/admin/dashboard/summary')->assertStatus(401);
        $this->getJson('/api/enseignant/dashboard/summary')->assertStatus(401);
        $this->getJson('/api/eleve/dashboard/summary')->assertStatus(401);
        $this->getJson('/api/parent/dashboard/summary')->assertStatus(401);

        // Student cannot access admin, teacher, or parent summaries
        $this->actingAs($student)->getJson('/api/admin/dashboard/summary')->assertStatus(403);
        $this->actingAs($student)->getJson('/api/enseignant/dashboard/summary')->assertStatus(403);
        $this->actingAs($student)->getJson('/api/parent/dashboard/summary')->assertStatus(403);

        // Teacher cannot access admin, student, or parent summaries
        $this->actingAs($teacher)->getJson('/api/admin/dashboard/summary')->assertStatus(403);
        $this->actingAs($teacher)->getJson('/api/eleve/dashboard/summary')->assertStatus(403);
        $this->actingAs($teacher)->getJson('/api/parent/dashboard/summary')->assertStatus(403);

        // Parent cannot access admin, teacher, or student summaries
        $this->actingAs($parent)->getJson('/api/admin/dashboard/summary')->assertStatus(403);
        $this->actingAs($parent)->getJson('/api/enseignant/dashboard/summary')->assertStatus(403);
        $this->actingAs($parent)->getJson('/api/eleve/dashboard/summary')->assertStatus(403);
    }

    public function test_admin_summary_returns_kpis_class_analytics_and_activity_log(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $admin->assignRole('admin');

        $degree = Degree::create(['name' => '1BAC SE', 'slug' => '1bac-se-dash']);
        $subject = Subject::create(['name' => 'Physique', 'code' => 'PC']);

        $student = User::factory()->create(['role' => 'student', 'degree_id' => $degree->id]);
        $student->assignRole('student');

        Grade::create([
            'student_id' => $student->id,
            'subject_id' => $subject->id,
            'entered_by' => $admin->id,
            'term'       => 'S1',
            'exam_type'  => 'DS',
            'score'      => 16,
            'max_score'  => 20,
            'graded_at'  => now()->toDateString(),
        ]);

        $res = $this->actingAs($admin)->getJson('/api/admin/dashboard/summary')->assertStatus(200);

        $res->assertJsonStructure([
            'data' => [
                'kpis' => ['students_count', 'teachers_count', 'degrees_count', 'attendance_rate', 'avg_grade_pct'],
                'class_analytics',
                'activity_trend',
                'attendance_watchlist',
                'activity_log',
            ],
        ]);

        $this->assertEquals(80.0, $res->json('data.kpis.avg_grade_pct'));
        // Zero attendance records -> attendance_rate MUST be null (never fake 100%)
        $this->assertNull($res->json('data.kpis.attendance_rate'));
        $this->assertSame(0, $res->json('data.kpis.attendance_marked_count'));
    }

    public function test_teacher_summary_is_strictly_scoped_to_assigned_classes_and_own_grades(): void
    {
        $degAssigned   = Degree::create(['name' => 'Assigned Class', 'slug' => 'assigned-cls']);
        $degUnassigned = Degree::create(['name' => 'Other Class', 'slug' => 'other-cls']);
        $subject       = Subject::create(['name' => 'Physique', 'code' => 'PC']);

        $teacherA = User::factory()->create(['role' => 'teacher', 'subject_id' => $subject->id]);
        $teacherA->assignRole('teacher');
        $teacherB = User::factory()->create(['role' => 'teacher', 'subject_id' => $subject->id]);
        $teacherB->assignRole('teacher');

        $studentA = User::factory()->create(['role' => 'student', 'degree_id' => $degAssigned->id]);
        $studentA->assignRole('student');
        $studentB = User::factory()->create(['role' => 'student', 'degree_id' => $degUnassigned->id]);
        $studentB->assignRole('student');

        Timetable::create([
            'degree_id'   => $degAssigned->id,
            'subject_id'  => $subject->id,
            'teacher_id'  => $teacherA->id,
            'day_of_week' => now()->dayOfWeekIso,
            'start_time'  => '09:00:00',
            'end_time'    => '10:30:00',
        ]);

        // Grade by Teacher A (18/20) and Grade by Teacher B (6/20)
        Grade::create([
            'student_id' => $studentA->id,
            'subject_id' => $subject->id,
            'teacher_id' => $teacherA->id,
            'entered_by' => $teacherA->id,
            'term'       => 'S1',
            'exam_type'  => 'DS',
            'score'      => 18,
            'max_score'  => 20,
        ]);
        Grade::create([
            'student_id' => $studentB->id,
            'subject_id' => $subject->id,
            'teacher_id' => $teacherB->id,
            'entered_by' => $teacherB->id,
            'term'       => 'S1',
            'exam_type'  => 'DS',
            'score'      => 6,
            'max_score'  => 20,
        ]);

        $res = $this->actingAs($teacherA)->getJson('/api/enseignant/dashboard/summary')->assertStatus(200);

        $classIds = collect($res->json('data.classes'))->pluck('id')->all();
        $this->assertEquals([$degAssigned->id], $classIds);
        $this->assertEquals(1, $res->json('data.kpis.grades_count'));
        $this->assertEquals(18.0, $res->json('data.kpis.avg_on_20'));
        $this->assertCount(1, $res->json('data.today_schedule'));
    }

    public function test_student_summary_returns_real_progress_no_fake_xp_and_only_own_records(): void
    {
        $degree  = Degree::create(['name' => 'Tronc Commun', 'slug' => 'tc-dash']);
        $subject = Subject::create(['name' => 'Maths', 'code' => 'MATH']);

        $student1 = User::factory()->create(['role' => 'student', 'degree_id' => $degree->id]);
        $student1->assignRole('student');
        $student2 = User::factory()->create(['role' => 'student', 'degree_id' => $degree->id]);
        $student2->assignRole('student');

        $exp = LabExperiment::create([
            'slug'               => 'ohm-law-dash-test',
            'title'              => 'Loi d\'Ohm',
            'description'        => 'Simulation de la loi d\'Ohm.',
            'subject'            => 'physics',
            'difficulty_level'   => 'beginner',
            'simulation_type'    => 'ohm_law',
            'default_parameters' => [],
            'instructions'       => [],
            'is_active'          => true,
        ]);

        $teacher = User::factory()->create(['role' => 'teacher']);
        $teacher->assignRole('teacher');

        $assignment = LabAssignment::create([
            'experiment_id' => $exp->id,
            'teacher_id'    => $teacher->id,
            'class_id'      => $degree->id,
            'title'         => 'TP Loi d\'Ohm',
        ]);

        LabSubmission::create([
            'assignment_id' => $assignment->id,
            'student_id'    => $student1->id,
            'status'        => 'submitted',
            'submitted_at'  => now(),
        ]);

        Grade::create([
            'student_id' => $student1->id,
            'subject_id' => $subject->id,
            'entered_by' => $student1->id,
            'term'       => 'S1',
            'exam_type'  => 'DS',
            'score'      => 15,
            'max_score'  => 20,
        ]);
        Grade::create([
            'student_id' => $student2->id,
            'subject_id' => $subject->id,
            'entered_by' => $student2->id,
            'term'       => 'S1',
            'exam_type'  => 'DS',
            'score'      => 4,
            'max_score'  => 20,
        ]);

        $res = $this->actingAs($student1)->getJson('/api/eleve/dashboard/summary')->assertStatus(200);

        $this->assertEquals(1, $res->json('data.elab_progress.completed_labs'));
        $this->assertArrayNotHasKey('gamification', $res->json('data'));
        $this->assertNull($res->json('data.kpis.attendance_rate'));
        $this->assertEquals(15.0, $res->json('data.kpis.avg_on_20'));
        $this->assertEquals(1, $res->json('data.kpis.grades_count'));
    }

    public function test_parent_summary_supports_multi_child_and_blocks_idor(): void
    {
        $degree  = Degree::create(['name' => '3ème Collège', 'slug' => '3ac-dash']);
        $subject = Subject::create(['name' => 'Français', 'code' => 'FR']);

        $parentA = User::factory()->create(['role' => 'parent']);
        $parentA->assignRole('parent');
        $parentB = User::factory()->create(['role' => 'parent']);
        $parentB->assignRole('parent');

        $child1 = User::factory()->create([
            'role'              => 'student',
            'degree_id'         => $degree->id,
            'student_parent_id' => $parentA->id,
            'firstname'         => 'Amina',
        ]);
        $child1->assignRole('student');

        $child2 = User::factory()->create([
            'role'              => 'student',
            'degree_id'         => $degree->id,
            'student_parent_id' => $parentA->id,
            'firstname'         => 'Youssef',
        ]);
        $child2->assignRole('student');

        $otherChild = User::factory()->create([
            'role'              => 'student',
            'degree_id'         => $degree->id,
            'student_parent_id' => $parentB->id,
            'firstname'         => 'Intrus',
        ]);
        $otherChild->assignRole('student');

        $session = AttendanceSession::create([
            'degree_id'    => $degree->id,
            'session_date' => now()->toDateString(),
        ]);

        AttendanceRecord::create([
            'attendance_session_id' => $session->id,
            'student_id'            => $child2->id,
            'status'                => 'absence',
            'date'                  => now()->toDateString(),
        ]);

        StudentRating::create([
            'student_id' => $child2->id,
            'rater_id'   => $parentA->id,
            'rater_role' => 'teacher',
            'term'       => 'S1',
            'period'     => now()->format('Y-m'),
            'stars'      => 5,
            'comment'    => 'Excellent comportement en classe.',
            'rated_at'   => now()->toDateString(),
        ]);

        // Switching to own child2 works
        $res = $this->actingAs($parentA)
            ->getJson("/api/parent/dashboard/summary?child_id={$child2->id}")
            ->assertStatus(200);

        $this->assertCount(2, $res->json('data.children'));
        $this->assertEquals($child2->id, $res->json('data.selected_child.id'));
        $this->assertEquals(1, $res->json('data.attendance.absences'));
        $this->assertCount(1, $res->json('data.feedback'));

        // Attempting IDOR to another parent's child MUST return 403
        $this->actingAs($parentA)
            ->getJson("/api/parent/dashboard/summary?child_id={$otherChild->id}")
            ->assertStatus(403);
    }
}
