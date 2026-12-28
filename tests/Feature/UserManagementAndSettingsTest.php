<?php

namespace Tests\Feature;

use App\Models\Degree;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class UserManagementAndSettingsTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;
    private Degree $degree;
    private Subject $subject;

    protected function setUp(): void
    {
        parent::setUp();

        foreach (['superadmin', 'admin', 'teacher', 'student', 'parent', 'boursier'] as $role) {
            Role::findOrCreate($role, 'web');
        }

        $this->degree = Degree::firstOrCreate(
            ['slug' => 'tronc-commun'],
            ['name' => 'Tronc Commun']
        );

        $this->subject = Subject::firstOrCreate(
            ['code' => 'MATH'],
            ['name' => 'Mathématiques']
        );

        $this->admin = User::create([
            'firstname'       => 'Admin',
            'lastname'        => 'Principal',
            'email'           => 'admin.principal@takwa.com',
            'password'        => Hash::make('AdminPass123!'),
            'gender'          => 'm',
            'role'            => 'admin',
            'is_approved'     => true,
            'approval_status' => 'approved',
        ]);
        $this->admin->syncRoleEverywhere('admin');
    }

    public function test_admin_can_create_another_admin_directly_with_female_gender(): void
    {
        $res = $this->actingAs($this->admin, 'sanctum')
            ->postJson('/api/admin/admin-users', [
                'firstname' => 'Salma',
                'lastname'  => 'Bennani',
                'email'     => 'salma.admin@takwa.com',
                'password'  => 'SecretPass123',
                'gender'    => 'f',
                'phone'     => '0611223344',
            ]);

        $res->assertCreated()
            ->assertJsonPath('data.firstname', 'Salma')
            ->assertJsonPath('data.gender', 'f')
            ->assertJsonPath('data.role', 'admin');

        $created = User::where('email', 'salma.admin@takwa.com')->firstOrFail();
        $this->assertTrue($created->hasRole('admin'));
        $this->assertSame('f', $created->gender);
        $this->assertTrue(Hash::check('SecretPass123', $created->password));

        // Appears in GET /api/admin/admins with gender included
        $list = $this->actingAs($this->admin, 'sanctum')->getJson('/api/admin/admins');
        $list->assertOk();
        $items = collect($list->json('data.data'));
        $found = $items->firstWhere('email', 'salma.admin@takwa.com');
        $this->assertNotNull($found);
        $this->assertSame('f', $found['gender']);
    }

    public function test_admin_can_also_create_admin_via_users_endpoint(): void
    {
        $res = $this->actingAs($this->admin, 'sanctum')
            ->postJson('/api/admin/users', [
                'firstname' => 'Kenza',
                'lastname'  => 'Tazi',
                'email'     => 'kenza.admin@takwa.com',
                'password'  => 'SecretPass123',
                'role'      => 'admin',
                'gender'    => 'Féminin',
            ]);

        $res->assertCreated()
            ->assertJsonPath('data.gender', 'f');

        $created = User::where('email', 'kenza.admin@takwa.com')->firstOrFail();
        $this->assertTrue($created->hasRole('admin'));
        $this->assertSame('f', $created->gender);
    }

    public function test_creating_student_with_female_gender_persists_f_and_never_defaults_to_m(): void
    {
        $res = $this->actingAs($this->admin, 'sanctum')
            ->postJson('/api/admin/users', [
                'firstname' => 'Ines',
                'lastname'  => 'El Idrissi',
                'email'     => 'ines.elidrissi@takwa.com',
                'password'  => 'StudentPass123',
                'role'      => 'student',
                'gender'    => 'f',
                'degree_id' => $this->degree->id,
            ]);

        $res->assertCreated()
            ->assertJsonPath('data.gender', 'f');

        $this->assertDatabaseHas('users', [
            'email'  => 'ines.elidrissi@takwa.com',
            'gender' => 'f',
        ]);
    }

    public function test_editing_user_without_password_preserves_existing_password(): void
    {
        $student = User::create([
            'firstname'       => 'Youssef',
            'lastname'        => 'Amrani',
            'email'           => 'youssef.amrani@takwa.com',
            'password'        => Hash::make('OriginalPass99'),
            'gender'          => 'm',
            'degree_id'       => $this->degree->id,
            'role'            => 'student',
            'is_approved'     => true,
            'approval_status' => 'approved',
        ]);
        $student->syncRoleEverywhere('student');

        // Send empty password string + updated gender & name
        $res = $this->actingAs($this->admin, 'sanctum')
            ->putJson("/api/admin/users/{$student->id}", [
                'firstname' => 'Youssra',
                'gender'    => 'f',
                'password'  => '',
            ]);

        $res->assertOk()
            ->assertJsonPath('data.firstname', 'Youssra')
            ->assertJsonPath('data.gender', 'f');

        $student->refresh();
        $this->assertSame('f', $student->gender);
        $this->assertTrue(Hash::check('OriginalPass99', $student->password));
    }

    public function test_editing_admin_without_password_preserves_existing_password(): void
    {
        $otherAdmin = User::create([
            'firstname'       => 'Nadia',
            'lastname'        => 'Fassi',
            'email'           => 'nadia.admin@takwa.com',
            'password'        => Hash::make('AdminOrig88'),
            'gender'          => 'm',
            'role'            => 'admin',
            'is_approved'     => true,
            'approval_status' => 'approved',
        ]);
        $otherAdmin->syncRoleEverywhere('admin');

        $res = $this->actingAs($this->admin, 'sanctum')
            ->putJson("/api/admin/admin-users/{$otherAdmin->id}", [
                'firstname' => 'Nadia',
                'lastname'  => 'El Fassi',
                'email'     => 'nadia.admin@takwa.com',
                'gender'    => 'f',
                'password'  => '',
            ]);

        $res->assertOk()
            ->assertJsonPath('data.lastname', 'El Fassi')
            ->assertJsonPath('data.gender', 'f');

        $otherAdmin->refresh();
        $this->assertTrue(Hash::check('AdminOrig88', $otherAdmin->password));
    }

    public function test_bulk_gender_update_updates_selected_students(): void
    {
        $s1 = User::create([
            'firstname' => 'Sara', 'lastname' => 'A', 'email' => 'sara.a@takwa.com',
            'password' => Hash::make('Pass12345'), 'gender' => 'm', 'degree_id' => $this->degree->id, 'role' => 'student',
        ]);
        $s2 = User::create([
            'firstname' => 'Hiba', 'lastname' => 'B', 'email' => 'hiba.b@takwa.com',
            'password' => Hash::make('Pass12345'), 'gender' => 'm', 'degree_id' => $this->degree->id, 'role' => 'student',
        ]);

        $res = $this->actingAs($this->admin, 'sanctum')
            ->postJson('/api/admin/users/bulk-gender', [
                'user_ids' => [$s1->id, $s2->id],
                'gender'   => 'f',
            ]);

        $res->assertOk()
            ->assertJsonPath('updated', 2)
            ->assertJsonPath('gender', 'f');

        $this->assertSame('f', $s1->fresh()->gender);
        $this->assertSame('f', $s2->fresh()->gender);
    }

    public function test_any_user_can_change_own_password_via_settings_endpoint(): void
    {
        $student = User::create([
            'firstname'       => 'Aya',
            'lastname'        => 'Chakir',
            'email'           => 'aya.chakir@takwa.com',
            'password'        => Hash::make('OldPass1234'),
            'gender'          => 'f',
            'degree_id'       => $this->degree->id,
            'role'            => 'student',
            'is_approved'     => true,
            'approval_status' => 'approved',
        ]);
        $student->syncRoleEverywhere('student');

        // Wrong current password rejected
        $this->actingAs($student, 'sanctum')
            ->putJson('/api/me/password', [
                'current_password'      => 'WrongPass123',
                'password'              => 'NewSecurePass1',
                'password_confirmation' => 'NewSecurePass1',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['current_password']);

        // Correct current password succeeds
        $this->actingAs($student, 'sanctum')
            ->putJson('/api/me/password', [
                'current_password'      => 'OldPass1234',
                'password'              => 'NewSecurePass1',
                'password_confirmation' => 'NewSecurePass1',
            ])
            ->assertOk();

        $this->assertTrue(Hash::check('NewSecurePass1', $student->fresh()->password));
    }
}
