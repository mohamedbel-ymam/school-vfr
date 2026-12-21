<?php

namespace Tests\Feature;

use App\Models\Degree;
use App\Models\Group;
use App\Models\Room;
use App\Models\Subject;
use App\Models\User;
use App\Services\DegreeResolver;
use Database\Seeders\DegreeSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class Bac2DegreeAndGroupTimetableTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;
    private User $teacher;
    private Degree $bac2;
    private Degree $troncCommun;
    private Subject $math;
    private Room $room;

    protected function setUp(): void
    {
        parent::setUp();

        foreach (['admin', 'teacher', 'student', 'parent'] as $role) {
            Role::firstOrCreate(['name' => $role, 'guard_name' => 'web']);
            Role::firstOrCreate(['name' => $role, 'guard_name' => 'sanctum']);
        }

        $this->seed(DegreeSeeder::class);

        $this->bac2        = Degree::where('slug', 'bac2')->firstOrFail();
        $this->troncCommun = Degree::where('slug', 'tronc-commun')->firstOrFail();

        $this->math = Subject::create(['name' => 'Mathématiques']);
        $this->room = Room::create(['name' => 'Salle A1']);

        $this->admin = User::create([
            'firstname' => 'Admin',
            'lastname'  => 'Takwa',
            'email'     => 'admin.bac2@takwa.com',
            'password'  => Hash::make('Password123!'),
            'role'      => 'admin',
        ]);
        $this->admin->assignRole('admin');

        $this->teacher = User::create([
            'firstname'  => 'Prof',
            'lastname'   => 'Maths',
            'email'      => 'prof.maths@takwa.com',
            'password'   => Hash::make('Password123!'),
            'role'       => 'teacher',
            'subject_id' => $this->math->id,
        ]);
        $this->teacher->assignRole('teacher');
    }

    private function makeStudent(string $first, string $email, ?int $degreeId = null): User
    {
        $student = User::create([
            'firstname' => $first,
            'lastname'  => 'Eleve',
            'email'     => $email,
            'password'  => Hash::make('Password123!'),
            'role'      => 'student',
            'degree_id' => $degreeId ?? $this->bac2->id,
        ]);
        $student->assignRole('student');

        return $student;
    }

    public function test_public_degrees_expose_single_bac2_and_hide_confidential_groups(): void
    {
        $this->assertDatabaseHas('degrees', [
            'slug' => 'bac2',
            'name' => '2ème Année Bac',
        ]);
        $this->assertDatabaseMissing('degrees', ['slug' => 'bac2-gr1']);
        $this->assertDatabaseMissing('degrees', ['slug' => 'bac2-gr2']);

        $response = $this->getJson('/api/degrees');
        $response->assertOk();

        $slugs = collect($response->json('data'))->pluck('slug')->all();
        $names = collect($response->json('data'))->pluck('name')->all();

        $this->assertContains('bac2', $slugs);
        $this->assertNotContains('bac2-gr1', $slugs);
        $this->assertNotContains('bac2-gr2', $slugs);
        foreach ($names as $name) {
            $this->assertStringNotContainsStringIgnoringCase('groupe 1', $name);
            $this->assertStringNotContainsStringIgnoringCase('groupe 2', $name);
        }
    }

    public function test_degree_resolver_maps_legacy_bac2_group_aliases_to_single_bac2(): void
    {
        $resolver = new DegreeResolver();

        foreach ([
            'bac2',
            'bac2-gr1',
            'bac2-gr2',
            '2ème Année Bac',
            '2ème Année Bac (Groupe 1)',
            '2ème Année Bac (Groupe 2)',
            '2eme annee bac groupe 1',
            '2eme annee bac groupe 2',
        ] as $alias) {
            $resolved = $resolver->resolveToId($alias);
            $this->assertSame($this->bac2->id, $resolved, "Failed mapping alias: {$alias}");
        }
    }

    public function test_admin_can_manage_confidential_groups_and_drag_drop_students_while_non_admin_is_blocked(): void
    {
        $studentA = $this->makeStudent('Salma', 'salma@takwa.com');
        $studentB = $this->makeStudent('Youssef', 'youssef@takwa.com');

        // Student & teacher cannot access admin groups endpoint
        $this->actingAs($studentA, 'sanctum')
            ->getJson('/api/admin/groups')
            ->assertForbidden();

        $this->actingAs($this->teacher, 'sanctum')
            ->getJson('/api/admin/groups')
            ->assertForbidden();

        // Admin creates confidential Groupe 1 and Groupe 2 under 2ème Année Bac (no 12-cap limit)
        $g1Res = $this->actingAs($this->admin, 'sanctum')
            ->postJson('/api/admin/groups', [
                'name'         => 'Groupe 1',
                'degree_id'    => $this->bac2->id,
                'max_capacity' => null,
            ])
            ->assertCreated();

        $g2Res = $this->actingAs($this->admin, 'sanctum')
            ->postJson('/api/admin/groups', [
                'name'      => 'Groupe 2',
                'degree_id' => $this->bac2->id,
            ])
            ->assertCreated();

        $group1Id = $g1Res->json('id');
        $group2Id = $g2Res->json('id');

        $this->assertNull(Group::find($group1Id)->max_capacity);

        // Assign Salma to Groupe 1, then drag-and-drop move her to Groupe 2
        $this->actingAs($this->admin, 'sanctum')
            ->postJson("/api/admin/groups/{$group1Id}/assign", ['student_id' => $studentA->id])
            ->assertOk();

        $this->assertSame($group1Id, $studentA->fresh()->group_id);

        $this->actingAs($this->admin, 'sanctum')
            ->postJson("/api/admin/groups/{$group2Id}/assign", ['student_id' => $studentA->id])
            ->assertOk();

        $studentA->refresh();
        $this->assertSame($group2Id, $studentA->group_id);
        $this->assertEquals([$group2Id], $studentA->groups()->pluck('groups.id')->all());

        // Assign Youssef to Groupe 1, then remove him back to "Sans groupe"
        $this->actingAs($this->admin, 'sanctum')
            ->postJson("/api/admin/groups/{$group1Id}/assign", ['student_id' => $studentB->id])
            ->assertOk();

        $this->actingAs($this->admin, 'sanctum')
            ->deleteJson("/api/admin/groups/{$group1Id}/students/{$studentB->id}")
            ->assertOk();

        $studentB->refresh();
        $this->assertNull($studentB->group_id);
        $this->assertCount(0, $studentB->groups()->get());
    }

    public function test_group_scoped_timetables_work_for_any_subject_and_isolate_students_privately(): void
    {
        $g1 = Group::create([
            'name'         => 'Groupe 1',
            'slug'         => 'bac2-groupe-1',
            'degree_id'    => $this->bac2->id,
            'max_capacity' => null,
        ]);
        $g2 = Group::create([
            'name'         => 'Groupe 2',
            'slug'         => 'bac2-groupe-2',
            'degree_id'    => $this->bac2->id,
            'max_capacity' => null,
        ]);
        $otherDegreeGroup = Group::create([
            'name'         => 'TC Groupe 1',
            'slug'         => 'tc-groupe-1',
            'degree_id'    => $this->troncCommun->id,
            'max_capacity' => null,
        ]);

        $studentG1   = $this->makeStudent('Amina', 'amina.g1@takwa.com');
        $studentG2   = $this->makeStudent('Karim', 'karim.g2@takwa.com');
        $studentNone = $this->makeStudent('Nadia', 'nadia.none@takwa.com');

        $this->actingAs($this->admin, 'sanctum')
            ->postJson("/api/admin/groups/{$g1->id}/assign", ['student_id' => $studentG1->id])
            ->assertOk();
        $this->actingAs($this->admin, 'sanctum')
            ->postJson("/api/admin/groups/{$g2->id}/assign", ['student_id' => $studentG2->id])
            ->assertOk();

        $monday = now()->startOfWeek()->toDateString();

        // Cross-degree group must be rejected with 422
        $this->actingAs($this->admin, 'sanctum')
            ->postJson('/api/admin/timetables', [
                'degree_id'   => $this->bac2->id,
                'group_id'    => $otherDegreeGroup->id,
                'subject_id'  => $this->math->id,
                'teacher_id'  => $this->teacher->id,
                'room_id'     => $this->room->id,
                'day_of_week' => 1,
                'hour_from'   => '08:30',
                'hour_to'     => '10:00',
                'week_start'  => $monday,
                'title'       => 'Invalid cross-degree',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['group_id']);

        // Create 1 common Bac2 slot, 1 Groupe 1 slot, and 1 Groupe 2 slot (all Mathématiques!)
        $this->actingAs($this->admin, 'sanctum')
            ->postJson('/api/admin/timetables', [
                'degree_id'   => $this->bac2->id,
                'group_id'    => null,
                'subject_id'  => $this->math->id,
                'teacher_id'  => $this->teacher->id,
                'room_id'     => $this->room->id,
                'day_of_week' => 1,
                'hour_from'   => '08:30',
                'hour_to'     => '10:00',
                'week_start'  => $monday,
                'title'       => 'Cours Commun Bac2',
            ])
            ->assertCreated();

        $this->actingAs($this->admin, 'sanctum')
            ->postJson('/api/admin/timetables', [
                'degree_id'   => $this->bac2->id,
                'group_id'    => $g1->id,
                'subject_id'  => $this->math->id,
                'teacher_id'  => $this->teacher->id,
                'room_id'     => $this->room->id,
                'day_of_week' => 2,
                'hour_from'   => '10:30',
                'hour_to'     => '12:00',
                'week_start'  => $monday,
                'title'       => 'TD Maths Gr1',
            ])
            ->assertCreated()
            ->assertJsonPath('item.group_id', $g1->id);

        $this->actingAs($this->admin, 'sanctum')
            ->postJson('/api/admin/timetables', [
                'degree_id'   => $this->bac2->id,
                'group_id'    => $g2->id,
                'subject_id'  => $this->math->id,
                'teacher_id'  => $this->teacher->id,
                'room_id'     => $this->room->id,
                'day_of_week' => 3,
                'hour_from'   => '14:00',
                'hour_to'     => '15:30',
                'week_start'  => $monday,
                'title'       => 'TD Maths Gr2',
            ])
            ->assertCreated()
            ->assertJsonPath('item.group_id', $g2->id);

        // Student in Groupe 1 sees common + Gr1 only, and group relation is NOT leaked
        $g1Timetable = $this->actingAs($studentG1, 'sanctum')
            ->getJson("/api/eleve/emploi-du-temps?week_start={$monday}")
            ->assertOk();

        $g1Titles = collect($g1Timetable->json('data'))->pluck('title')->all();
        $this->assertEqualsCanonicalizing(['Cours Commun Bac2', 'TD Maths Gr1'], $g1Titles);
        foreach ($g1Timetable->json('data') as $slot) {
            $this->assertArrayNotHasKey('group', $slot);
        }

        // Student dashboard summary also shows common (day 1) + Gr1 (day 2) only, never Gr2 (day 3)
        $g1Summary = $this->actingAs($studentG1, 'sanctum')
            ->getJson('/api/eleve/dashboard/summary')
            ->assertOk();
        $summaryDays = collect($g1Summary->json('data.timetable'))->pluck('day_of_week')->all();
        $this->assertEqualsCanonicalizing([1, 2], $summaryDays);

        // Student in Groupe 2 sees common + Gr2 only
        $g2Timetable = $this->actingAs($studentG2, 'sanctum')
            ->getJson("/api/eleve/emploi-du-temps?week_start={$monday}")
            ->assertOk();
        $this->assertEqualsCanonicalizing(
            ['Cours Commun Bac2', 'TD Maths Gr2'],
            collect($g2Timetable->json('data'))->pluck('title')->all()
        );

        // Student without a group sees ONLY common slot
        $noneTimetable = $this->actingAs($studentNone, 'sanctum')
            ->getJson("/api/eleve/emploi-du-temps?week_start={$monday}")
            ->assertOk();
        $this->assertEqualsCanonicalizing(
            ['Cours Commun Bac2'],
            collect($noneTimetable->json('data'))->pluck('title')->all()
        );
    }

    public function test_recurring_slots_teacher_group_visibility_parent_confidentiality_and_week_duplication(): void
    {
        $g1 = Group::create([
            'name'         => 'Groupe 1',
            'slug'         => 'bac2-rec-g1',
            'degree_id'    => $this->bac2->id,
            'max_capacity' => null,
        ]);

        $student = $this->makeStudent('Lina', 'lina.rec@takwa.com');
        $parent = User::create([
            'firstname' => 'Parent',
            'lastname'  => 'Lina',
            'email'     => 'parent.lina@takwa.com',
            'password'  => Hash::make('Password123!'),
            'role'      => 'parent',
        ]);
        $parent->assignRole('parent');
        $student->update(['student_parent_id' => $parent->id]);

        $this->actingAs($this->admin, 'sanctum')
            ->postJson("/api/admin/groups/{$g1->id}/assign", ['student_id' => $student->id])
            ->assertOk();

        $week1 = '2026-12-21';
        $week2 = '2026-12-28';

        // 1. Recurring slot (week_start = null) for Groupe 1
        $this->actingAs($this->admin, 'sanctum')
            ->postJson('/api/admin/timetables', [
                'degree_id'   => $this->bac2->id,
                'group_id'    => $g1->id,
                'subject_id'  => $this->math->id,
                'teacher_id'  => $this->teacher->id,
                'room_id'     => $this->room->id,
                'day_of_week' => 1,
                'hour_from'   => '08:30',
                'hour_to'     => '10:00',
                'week_start'  => null,
                'title'       => 'Cours Fixe Hebdo',
            ])
            ->assertCreated();

        // 2. Week-1-only slot
        $this->actingAs($this->admin, 'sanctum')
            ->postJson('/api/admin/timetables', [
                'degree_id'   => $this->bac2->id,
                'group_id'    => null,
                'subject_id'  => $this->math->id,
                'teacher_id'  => $this->teacher->id,
                'room_id'     => $this->room->id,
                'day_of_week' => 4,
                'hour_from'   => '14:00',
                'hour_to'     => '15:30',
                'week_start'  => $week1,
                'title'       => 'Interro Semaine 1',
            ])
            ->assertCreated();

        // Teacher sees BOTH degree and group name on week 2 (recurring slot still appears!)
        $teacherRes = $this->actingAs($this->teacher, 'sanctum')
            ->getJson("/api/enseignant/emploi-du-temps?week_start={$week2}")
            ->assertOk();
        $this->assertCount(1, $teacherRes->json('data'));
        $this->assertSame('Cours Fixe Hebdo', $teacherRes->json('data.0.title'));
        $this->assertSame('2ème Année Bac', $teacherRes->json('data.0.degree.name'));
        $this->assertSame('Groupe 1', $teacherRes->json('data.0.group.name'));

        // Parent sees recurring + week 1 slot on week 1, with degree exposed but group confidential
        $parentRes = $this->actingAs($parent, 'sanctum')
            ->getJson("/api/parent/emploi-du-temps?child_id={$student->id}&week_start={$week1}")
            ->assertOk();
        $this->assertEqualsCanonicalizing(
            ['Cours Fixe Hebdo', 'Interro Semaine 1'],
            collect($parentRes->json('data'))->pluck('title')->all()
        );
        foreach ($parentRes->json('data') as $slot) {
            $this->assertSame('2ème Année Bac', $slot['degree']['name'] ?? null);
            $this->assertArrayNotHasKey('group', $slot);
        }

        // Duplicate week 1 -> week 2 (should copy ONLY week-1-specific slot, idempotently)
        $this->actingAs($this->admin, 'sanctum')
            ->postJson('/api/admin/timetables/duplicate-week', [
                'from_week' => $week1,
                'to_week'   => $week2,
                'degree_id' => $this->bac2->id,
            ])
            ->assertOk()
            ->assertJsonPath('created', 1);

        // Re-running duplicate-week is idempotent (0 created)
        $this->actingAs($this->admin, 'sanctum')
            ->postJson('/api/admin/timetables/duplicate-week', [
                'from_week' => $week1,
                'to_week'   => $week2,
                'degree_id' => $this->bac2->id,
            ])
            ->assertOk()
            ->assertJsonPath('created', 0);

        // Student on week 2 now sees BOTH the recurring slot AND the duplicated slot
        $studentW2 = $this->actingAs($student, 'sanctum')
            ->getJson("/api/eleve/emploi-du-temps?week_start={$week2}")
            ->assertOk();
        $this->assertEqualsCanonicalizing(
            ['Cours Fixe Hebdo', 'Interro Semaine 1'],
            collect($studentW2->json('data'))->pluck('title')->all()
        );
    }
}
