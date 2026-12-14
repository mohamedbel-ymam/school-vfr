<?php

namespace Tests\Feature;

use App\Mail\InfoSessionReminderMail;
use App\Models\Degree;
use App\Models\Group;
use App\Models\InfoSmsSchedule;
use App\Models\PushSubscription;
use App\Models\SmsLog;
use App\Models\User;
use App\Services\Push\VapidKeyGenerator;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class MultiChannelSessionNotificationsTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;
    private User $studentWithPush;
    private User $studentWithoutPush;
    private User $parent1;
    private User $parent2;
    private Group $group;
    private string $fakeClientPublicKey;
    private string $fakeClientAuthToken;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();

        foreach (['superadmin', 'admin', 'teacher', 'student', 'parent', 'boursier'] as $r) {
            Role::findOrCreate($r, 'web');
        }

        // Configure fresh valid P-256 VAPID keys in memory for tests
        $vapid = VapidKeyGenerator::generate();
        config([
            'services.webpush.public_key'  => $vapid['publicKey'],
            'services.webpush.private_key' => $vapid['privateKey'],
            'services.webpush.subject'     => 'mailto:admin@takwa.com',
        ]);

        // Generate valid P-256 client key material for RFC 8291 encryption tests
        $clientKeys = VapidKeyGenerator::generate();
        $this->fakeClientPublicKey = $clientKeys['publicKey'];
        $this->fakeClientAuthToken = VapidKeyGenerator::base64UrlEncode(random_bytes(16));

        $degree = Degree::create(['name' => 'TC Sciences', 'slug' => 'tc-sciences-mc']);

        $this->admin = User::factory()->create(['role' => 'admin']);
        $this->admin->assignRole('admin');

        $this->parent1 = User::factory()->create(['role' => 'parent', 'email' => 'parent1@example.com']);
        $this->parent1->assignRole('parent');

        $this->parent2 = User::factory()->create(['role' => 'parent', 'email' => 'parent2@example.com']);
        $this->parent2->assignRole('parent');

        $this->group = Group::create([
            'degree_id'    => $degree->id,
            'name'         => 'TC Sciences — Groupe 1',
            'slug'         => 'tc-sciences-g1-mc',
            'max_capacity' => 12,
        ]);

        $this->studentWithPush = new User();
        $this->studentWithPush->forceFill([
            'firstname'         => 'Salma',
            'lastname'          => 'Alami',
            'email'             => 'salma.alami@takwa.com',
            'phone'             => '0611111111',
            'password'          => Hash::make('Secret1234'),
            'degree_id'         => $degree->id,
            'group_id'          => $this->group->id,
            'student_parent_id' => $this->parent1->id,
            'role'              => 'student',
            'is_approved'       => true,
            'approval_status'   => 'approved',
        ])->save();
        $this->studentWithPush->syncRoleEverywhere('student');

        $this->studentWithoutPush = new User();
        $this->studentWithoutPush->forceFill([
            'firstname'         => 'Omar',
            'lastname'          => 'Bennani',
            'email'             => 'omar.bennani@takwa.com',
            'phone'             => '0622222222',
            'password'          => Hash::make('Secret1234'),
            'degree_id'         => $degree->id,
            'group_id'          => $this->group->id,
            'student_parent_id' => $this->parent2->id,
            'role'              => 'student',
            'is_approved'       => true,
            'approval_status'   => 'approved',
        ])->save();
        $this->studentWithoutPush->syncRoleEverywhere('student');

        $this->group->students()->attach([
            $this->studentWithPush->id    => ['role' => 'student'],
            $this->studentWithoutPush->id => ['role' => 'student'],
        ]);
    }

    public function test_vapid_artisan_command_outputs_valid_keys(): void
    {
        $this->artisan('webpush:vapid')
            ->expectsOutputToContain('VAPID_PUBLIC_KEY=')
            ->expectsOutputToContain('VAPID_PRIVATE_KEY=')
            ->assertExitCode(0);
    }

    public function test_push_subscription_api_and_group_push_coverage_count(): void
    {
        $endpoint = 'https://fcm.googleapis.com/fcm/send/test-sub-1';

        $this->actingAs($this->studentWithPush)
            ->getJson('/api/push/vapid-public-key')
            ->assertStatus(200)
            ->assertJsonPath('configured', true)
            ->assertJsonPath('subscriptions_count', 0);

        $this->actingAs($this->studentWithPush)
            ->postJson('/api/push/subscribe', [
                'endpoint' => $endpoint,
                'keys'     => [
                    'p256dh' => $this->fakeClientPublicKey,
                    'auth'   => $this->fakeClientAuthToken,
                ],
            ])
            ->assertStatus(201)
            ->assertJsonPath('subscriptions_count', 1);

        // Admin groups endpoint reflects exact push coverage (1/2)
        $this->actingAs($this->admin)
            ->getJson('/api/admin/info-sessions/groups')
            ->assertStatus(200)
            ->assertJsonPath('data.0.students_count', 2)
            ->assertJsonPath('data.0.push_active_count', 1);

        // Unsubscribe works cleanly
        $this->actingAs($this->studentWithPush)
            ->deleteJson('/api/push/unsubscribe', ['endpoint' => $endpoint])
            ->assertStatus(200)
            ->assertJsonPath('subscriptions_count', 0);
    }

    public function test_multichannel_dispatch_in_app_push_email_parents_and_sms_fallback_only(): void
    {
        Mail::fake();
        Http::fake([
            'https://fcm.googleapis.com/*' => Http::response('', 201),
        ]);

        // Only studentWithPush subscribes to Web Push
        PushSubscription::create([
            'user_id'    => $this->studentWithPush->id,
            'endpoint'   => 'https://fcm.googleapis.com/fcm/send/salma-device-1',
            'public_key' => $this->fakeClientPublicKey,
            'auth_token' => $this->fakeClientAuthToken,
        ]);

        // Admin dispatches on ALL 3 channels with include_parents=true & sms_fallback_only=true
        $res = $this->actingAs($this->admin)->postJson('/api/admin/info-sessions/notifications/send', [
            'group_id'          => $this->group->id,
            'session_date'      => '2026-12-20',
            'session_time'      => '15h30',
            'message'           => 'Bonjour {prenom}, séance informatique ({groupe}) le {date} à {heure}.',
            'channels'          => ['in_app_push', 'email', 'sms'],
            'include_parents'   => true,
            'sms_fallback_only' => true,
        ])->assertStatus(200);

        // In-App sent to both students (2)
        $res->assertJsonPath('summary.by_channel.in_app.sent', 2);
        // Web Push sent to Salma (1), skipped for Omar (1)
        $res->assertJsonPath('summary.by_channel.web_push.sent', 1);
        $res->assertJsonPath('summary.by_channel.web_push.skipped', 1);
        // Emails sent to 2 students + 2 parents = 4
        Mail::assertSent(InfoSessionReminderMail::class, 4);
        // SMS fallback-only: skipped for Salma (has Push!), logged for Omar (no Push!)
        $res->assertJsonPath('summary.by_channel.sms.skipped', 1);
        $res->assertJsonPath('summary.by_channel.sms.logged', 1);

        // Verify real RFC 8291/8292 Web Push HTTP request headers were sent
        Http::assertSent(function ($request) {
            return str_starts_with($request->url(), 'https://fcm.googleapis.com/fcm/send/salma-device-1')
                && str_starts_with((string) $request->header('Authorization')[0], 'vapid t=')
                && ($request->header('Content-Encoding')[0] ?? '') === 'aes128gcm';
        });

        // Student dashboard reminder endpoint returns the latest In-App reminder
        $this->actingAs($this->studentWithPush)
            ->getJson('/api/eleve/info-session-reminder')
            ->assertStatus(200)
            ->assertJsonPath('reminder.session_time', '15h30')
            ->assertJsonPath('push.subscriptions_count', 1);

        // Unified logs filter by channel works accurately
        $this->actingAs($this->admin)
            ->getJson('/api/admin/info-sessions/notifications/logs?channel=email')
            ->assertStatus(200)
            ->assertJsonCount(4, 'data');

        $this->actingAs($this->admin)
            ->getJson('/api/admin/info-sessions/notifications/logs?channel=web_push')
            ->assertStatus(200)
            ->assertJsonCount(2, 'data');
    }

    public function test_expired_push_subscription_410_gone_is_deleted_automatically(): void
    {
        Http::fake([
            'https://fcm.googleapis.com/*' => Http::response('Gone', 410),
        ]);

        $sub = PushSubscription::create([
            'user_id'    => $this->studentWithPush->id,
            'endpoint'   => 'https://fcm.googleapis.com/fcm/send/expired-endpoint',
            'public_key' => $this->fakeClientPublicKey,
            'auth_token' => $this->fakeClientAuthToken,
        ]);

        $this->actingAs($this->admin)->postJson('/api/admin/info-sessions/notifications/send', [
            'group_id'     => $this->group->id,
            'session_time' => '10h00',
            'message'      => 'Séance informatique à {heure}.',
            'channels'     => ['in_app_push'],
        ])->assertStatus(200)
          ->assertJsonPath('summary.by_channel.web_push.expired_removed', 1);

        $this->assertDatabaseMissing('push_subscriptions', ['id' => $sub->id]);
    }

    public function test_scheduled_multichannel_dispatch_respects_channels_and_parent_flag(): void
    {
        Mail::fake();

        $sched = InfoSmsSchedule::create([
            'group_id'          => $this->group->id,
            'session_date'      => now()->addDay()->toDateString(),
            'session_time'      => '16h30',
            'send_at'           => now()->subMinute(),
            'message_template'  => 'Rappel {prenom} : séance à {heure}.',
            'channels'          => ['in_app_push', 'email'],
            'include_parents'   => false,
            'sms_fallback_only' => false,
            'auto_enabled'      => true,
            'status'            => InfoSmsSchedule::STATUS_PENDING,
            'created_by'        => $this->admin->id,
        ]);

        Artisan::call('info-sms:dispatch-due');

        $this->assertSame(InfoSmsSchedule::STATUS_SENT, $sched->fresh()->status);
        // Only the 2 students receive email (include_parents = false)
        Mail::assertSent(InfoSessionReminderMail::class, 2);
        // Both students got In-App notification
        $this->assertSame(2, SmsLog::where('schedule_id', $sched->id)->where('channel', SmsLog::CHANNEL_IN_APP)->count());
        // Zero SMS sent because 'sms' channel was not selected
        $this->assertSame(0, SmsLog::where('schedule_id', $sched->id)->where('channel', SmsLog::CHANNEL_SMS)->count());
    }
}
