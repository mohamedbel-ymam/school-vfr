<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class AuthenticationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        foreach (['superadmin', 'admin', 'teacher', 'student', 'parent', 'boursier'] as $r) {
            Role::findOrCreate($r);
        }
    }

    public function test_users_can_authenticate_via_api_login_and_fetch_profile(): void
    {
        $user = User::factory()->create(['role' => 'student']);
        $user->assignRole('student');

        $response = $this->postJson('/api/connexion', [
            'login'    => $user->email,
            'password' => 'password',
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('data.id', $user->id)
            ->assertJsonPath('data.email', $user->email);

        $this->assertAuthenticatedAs($user);

        $this->getJson('/api/me')
            ->assertStatus(200)
            ->assertJsonPath('data.id', $user->id);
    }

    public function test_users_cannot_authenticate_with_invalid_password(): void
    {
        $user = User::factory()->create(['role' => 'student']);
        $user->assignRole('student');

        $this->postJson('/api/connexion', [
            'login'    => $user->email,
            'password' => 'wrong-password',
        ])->assertStatus(401);

        $this->assertGuest();
    }

    public function test_users_can_logout_via_api(): void
    {
        $user = User::factory()->create(['role' => 'student']);
        $user->assignRole('student');

        $this->actingAs($user)
            ->postJson('/api/deconnexion')
            ->assertStatus(200);
    }

    public function test_public_self_registration_route_is_disabled(): void
    {
        $this->postJson('/register', [
            'name'                  => 'Intruder',
            'email'                 => 'intruder@example.com',
            'password'              => 'password123',
            'password_confirmation' => 'password123',
        ])->assertStatus(404);
    }
}
