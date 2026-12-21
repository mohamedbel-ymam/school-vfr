<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Notifications\NotificationDateResolver;
use Illuminate\Http\Request;
use Illuminate\Notifications\DatabaseNotification;

class NotificationController extends Controller
{
    /**
     * GET /api/notifications
     * Query params:
     *   - page (int, default 1)
     *   - per_page (int, 5..50, default 15)
     *   - unread (bool) -> only unread if true
     *   - scope (string: all | upcoming | past, default all)
     */
    public function index(Request $r)
    {
        $user  = $r->user();
        $now   = now();
        $scope = strtolower(trim((string) $r->query('scope', 'all')));

        $q = $user->notifications()->latest();

        if ($r->boolean('unread')) {
            $q->whereNull('read_at');
        }

        $page    = max(1, (int) $r->integer('page', 1));
        $perPage = min(50, max(5, (int) $r->integer('per_page', 15)));

        $formatItem = function (DatabaseNotification $n) use ($now) {
            $data     = $n->data ?? [];
            $targetAt = NotificationDateResolver::resolveTargetAt($n);
            $isPast   = $targetAt ? $targetAt->lt($now) : false;

            return [
                'id'         => $n->id,
                'title'      => $data['title'] ?? '',
                'message'    => $data['message'] ?? ($data['description'] ?? ''),
                'target_at'  => $targetAt?->toIso8601String(),
                'is_past'    => $isPast,
                'is_upcoming'=> $targetAt ? $targetAt->gte($now) : false,
                'meta'       => [
                    'type'             => $data['type']             ?? null,
                    'broadcast_id'     => $data['broadcast_id']     ?? null,
                    'audience'         => $data['audience']         ?? null,
                    'degree_id'        => $data['degree_id']        ?? null,
                    'group_id'         => $data['group_id']         ?? null,
                    'group_name'       => $data['group_name']       ?? null,
                    'session_date'     => $data['session_date']     ?? null,
                    'session_time'     => $data['session_time']     ?? null,
                    'session_datetime' => $data['session_datetime'] ?? null,
                    'starts_at'        => $data['starts_at']        ?? null,
                    'ends_at'          => $data['ends_at']          ?? null,
                    'due_at'           => $data['due_at']           ?? null,
                    'cta_url'          => $data['cta_url']          ?? null,
                    'user_id'          => $data['user_id']          ?? null,
                    'user_ids'         => $data['user_ids']         ?? [],
                    'sent_by'          => $data['sent_by']          ?? null,
                    'channels'         => $data['channels']         ?? ['database'],
                ],
                'read_at'    => $n->read_at,
                'created_at' => $n->created_at,
            ];
        };

        // When filtering by temporal scope (upcoming / past), evaluate against resolved target_at
        if (in_array($scope, ['upcoming', 'past'], true)) {
            $all = $q->limit(150)->get()->map($formatItem);

            $filtered = $all->filter(function (array $item) use ($scope) {
                if ($scope === 'upcoming') {
                    return $item['is_upcoming'] === true;
                }
                return $item['is_past'] === true;
            });

            if ($scope === 'upcoming') {
                // Show soonest upcoming notification first
                $filtered = $filtered->sortBy('target_at')->values();
            } else {
                $filtered = $filtered->values();
            }

            $total = $filtered->count();
            $slice = $filtered->forPage($page, $perPage)->values();

            return response()->json([
                'data' => $slice,
                'meta' => [
                    'current_page' => $page,
                    'last_page'    => max(1, (int) ceil($total / $perPage)),
                    'per_page'     => $perPage,
                    'total'        => $total,
                ],
                'unread_count' => $user->unreadNotifications()->count(),
            ]);
        }

        $paginator = $q->paginate($perPage, ['*'], 'page', $page);
        $items = collect($paginator->items())->map($formatItem)->values();

        return response()->json([
            'data' => $items,
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page'    => $paginator->lastPage(),
                'per_page'     => $paginator->perPage(),
                'total'        => $paginator->total(),
            ],
            'unread_count' => $user->unreadNotifications()->count(),
        ]);
    }

    /**
     * POST /api/notifications/{id}/read
     * Marks a single notification as read.
     */
    public function markRead(Request $r, string $id)
    {
        /** @var DatabaseNotification $n */
        $n = $r->user()->notifications()->whereKey($id)->firstOrFail();
        if (is_null($n->read_at)) {
            $n->markAsRead();
        }
        return response()->json(['ok' => true]);
    }

    /**
     * POST /api/notifications/read-all
     * Marks all unread notifications as read for the current user.
     */
    public function markAllRead(Request $r)
    {
        $r->user()->unreadNotifications()->update(['read_at' => now()]);
        return response()->json(['ok' => true]);
    }

    /**
     * DELETE /api/notifications/{id}
     * (Optional) Allow a user to remove a single notification from their inbox.
     * Add the route only if you want this capability.
     */
    public function destroy(Request $r, string $id)
    {
        $deleted = $r->user()
            ->notifications()
            ->whereKey($id)
            ->delete();

        return response()->json(['ok' => true, 'deleted' => $deleted]);
    }
}

