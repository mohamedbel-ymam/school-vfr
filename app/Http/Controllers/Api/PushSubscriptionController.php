<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Group;
use App\Models\PushSubscription;
use App\Services\Push\WebPushService;
use Illuminate\Http\Request;

class PushSubscriptionController extends Controller
{
    public function __construct(private readonly WebPushService $webPush)
    {
    }

    /**
     * GET /api/push/vapid-public-key
     * Returns public VAPID key and current user's active push subscription count.
     */
    public function vapidPublicKey(Request $request)
    {
        $user = $request->user();

        return response()->json([
            'public_key'          => (string) config('services.webpush.public_key', ''),
            'configured'          => $this->webPush->isConfigured(),
            'subscriptions_count' => $user ? $user->pushSubscriptions()->count() : 0,
        ]);
    }

    /**
     * POST /api/push/subscribe
     * Saves or updates a browser Web Push subscription for the authenticated user.
     */
    public function subscribe(Request $request)
    {
        $data = $request->validate([
            'endpoint'         => ['required', 'string', 'url', 'max:2000'],
            'keys'             => ['required', 'array'],
            'keys.p256dh'      => ['required', 'string', 'max:255'],
            'keys.auth'        => ['required', 'string', 'max:255'],
            'content_encoding' => ['nullable', 'string', 'max:32'],
        ]);

        $endpoint = trim($data['endpoint']);
        $hash = hash('sha256', $endpoint);

        $sub = PushSubscription::updateOrCreate(
            ['endpoint_hash' => $hash],
            [
                'user_id'          => $request->user()->id,
                'endpoint'         => $endpoint,
                'public_key'       => trim($data['keys']['p256dh']),
                'auth_token'       => trim($data['keys']['auth']),
                'content_encoding' => $data['content_encoding'] ?? 'aes128gcm',
                'user_agent'       => mb_substr((string) $request->userAgent(), 0, 255),
                'last_used_at'     => now(),
            ]
        );

        return response()->json([
            'message'             => 'Notifications Push activées sur cet appareil.',
            'id'                  => $sub->id,
            'subscriptions_count' => $request->user()->pushSubscriptions()->count(),
        ], 201);
    }

    /**
     * DELETE /api/push/unsubscribe
     * Removes a push subscription belonging to the authenticated user.
     */
    public function unsubscribe(Request $request)
    {
        $data = $request->validate([
            'endpoint' => ['required', 'string', 'max:2000'],
        ]);

        $hash = hash('sha256', trim($data['endpoint']));
        $deleted = PushSubscription::query()
            ->where('user_id', $request->user()->id)
            ->where('endpoint_hash', $hash)
            ->delete();

        return response()->json([
            'message'             => 'Notifications Push désactivées sur cet appareil.',
            'deleted'             => $deleted,
            'subscriptions_count' => $request->user()->pushSubscriptions()->count(),
        ]);
    }

    /**
     * GET /api/eleve/info-session-reminder
     * Returns the latest "Séance d'informatique" reminder notification and Push status for the Student Dashboard banner.
     */
    public function studentReminder(Request $request)
    {
        $user = $request->user();

        $latest = $user->notifications()
            ->latest()
            ->limit(25)
            ->get()
            ->first(function ($n) {
                $data = $n->data ?? [];
                return ($data['type'] ?? null) === 'info_session_reminder';
            });

        $group = null;
        if ($user->group_id) {
            $group = Group::with('degree:id,name,slug')->find($user->group_id, ['id', 'name', 'degree_id']);
        }
        if (!$group) {
            $group = $user->groups()->with('degree:id,name,slug')->first(['groups.id', 'groups.name', 'groups.degree_id']);
        }

        return response()->json([
            'reminder' => $latest ? [
                'id'               => $latest->id,
                'title'            => $latest->data['title'] ?? '',
                'message'          => $latest->data['message'] ?? '',
                'group_name'       => $latest->data['group_name'] ?? $group?->name,
                'session_date'     => $latest->data['session_date'] ?? null,
                'session_time'     => $latest->data['session_time'] ?? null,
                'session_datetime' => $latest->data['session_datetime'] ?? null,
                'read_at'          => $latest->read_at,
                'created_at'       => $latest->created_at,
            ] : null,
            'group' => $group ? [
                'id'     => $group->id,
                'name'   => $group->name,
                'degree' => $group->degree?->name,
            ] : null,
            'push' => [
                'configured'          => $this->webPush->isConfigured(),
                'public_key'          => (string) config('services.webpush.public_key', ''),
                'subscriptions_count' => $user->pushSubscriptions()->count(),
            ],
        ]);
    }
}
