<?php

namespace App\Http\Controllers\Api\Lab;

use App\Http\Controllers\Controller;
use App\Models\AppSetting;
use App\Services\Elab\ElabSubjectScopeService;
use Illuminate\Http\Request;

class ElabAccessSettingsController extends Controller
{
    public function __construct(
        protected ElabSubjectScopeService $scopeService
    ) {}

    /**
     * GET /api/elab/access
     * Authenticated status check used by student/teacher sidebars and E-Lab views.
     */
    public function status(Request $request)
    {
        $user = $request->user();
        $enabled = AppSetting::isElabStudentAccessEnabled();

        $canOpen = $enabled
            || ($user && ($user->isAdminOrSuperAdmin() || $user->isTeacher() || $user->isParent()));

        return response()->json([
            'student_access_enabled' => $enabled,
            'can_open_elab'          => $canOpen,
            'elab_scope'             => $user ? $this->scopeService->metadataFor($user) : null,
        ]);
    }

    /**
     * GET /api/admin/elab/settings
     * Admin view of E-Lab student access setting with audit metadata.
     */
    public function adminShow()
    {
        $row = AppSetting::query()
            ->with('updater:id,firstname,lastname')
            ->where('key', AppSetting::KEY_ELAB_STUDENT_ACCESS)
            ->first();

        return response()->json([
            'student_access_enabled' => AppSetting::isElabStudentAccessEnabled(),
            'updated_at'             => optional($row?->updated_at)->toIso8601String(),
            'updated_by'             => $row?->updater ? [
                'id'   => $row->updater->id,
                'name' => $row->updater->full_name,
            ] : null,
        ]);
    }

    /**
     * PATCH /api/admin/elab/settings/student-access
     * Admin toggle to open or restrict student access to E-Lab (useful in dev / preproduction).
     */
    public function toggleStudentAccess(Request $request)
    {
        $data = $request->validate([
            'student_access_enabled' => ['sometimes', 'boolean'],
        ]);

        $current = AppSetting::isElabStudentAccessEnabled();
        $next = array_key_exists('student_access_enabled', $data)
            ? (bool) $data['student_access_enabled']
            : !$current;

        $setting = AppSetting::setBool(
            AppSetting::KEY_ELAB_STUDENT_ACCESS,
            $next,
            $request->user()?->id
        );

        return response()->json([
            'message'                => $next
                ? "Accès E-Lab ouvert aux étudiants."
                : "Accès E-Lab restreint aux étudiants (mode préproduction actif).",
            'student_access_enabled' => $next,
            'updated_at'             => optional($setting->updated_at)->toIso8601String(),
            'updated_by'             => $setting->updater ? [
                'id'   => $setting->updater->id,
                'name' => $setting->updater->full_name,
            ] : null,
        ]);
    }
}
