<?php

namespace App\Http\Controllers\Api\StudentDeploy;

use App\Http\Controllers\Controller;
use App\Models\AppSetting;
use App\Models\StudentDeployment;
use App\Services\StudentDeploy\ProjectArchiveValidator;
use App\Services\StudentDeploy\StudentDeployAiAuditService;
use App\Services\StudentDeploy\StudentDeployPublisher;
use App\Services\StudentDeploy\StudentDeploySecurityAuditService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\File;
use Symfony\Component\HttpFoundation\Response;

class TeacherStudentDeployController extends Controller
{
    private const PREVIEW_MIME = [
        'html'  => 'text/html; charset=UTF-8',
        'htm'   => 'text/html; charset=UTF-8',
        'css'   => 'text/css; charset=UTF-8',
        'js'    => 'application/javascript; charset=UTF-8',
        'mjs'   => 'application/javascript; charset=UTF-8',
        'json'  => 'application/json; charset=UTF-8',
        'svg'   => 'image/svg+xml',
        'png'   => 'image/png',
        'jpg'   => 'image/jpeg',
        'jpeg'  => 'image/jpeg',
        'gif'   => 'image/gif',
        'webp'  => 'image/webp',
        'ico'   => 'image/x-icon',
        'woff'  => 'font/woff',
        'woff2' => 'font/woff2',
        'ttf'   => 'font/ttf',
        'txt'   => 'text/plain; charset=UTF-8',
        'mp3'   => 'audio/mpeg',
        'mp4'   => 'video/mp4',
        'pdf'   => 'application/pdf',
    ];

    public function __construct(
        private readonly ProjectArchiveValidator $validator,
        private readonly StudentDeployPublisher $publisher,
        private readonly StudentDeployAiAuditService $aiAudit,
        private readonly StudentDeploySecurityAuditService $securityAudit,
    ) {
    }

    /**
     * GET /api/teacher/student-projects
     */
    public function index(Request $request)
    {
        $query = StudentDeployment::query()
            ->with([
                'student:id,firstname,lastname,email,degree_id,group_id',
                'student.degree:id,name',
                'reviewer:id,firstname,lastname',
            ])
            ->orderByRaw("CASE status WHEN 'pending_review' THEN 0 WHEN 'published' THEN 1 WHEN 'rejected' THEN 2 ELSE 3 END")
            ->orderByDesc('updated_at');

        $status = (string) $request->query('status', 'all');
        if ($status !== '' && $status !== 'all') {
            $query->where('status', $status);
        }

        $type = (string) $request->query('project_type', 'all');
        if ($type !== '' && $type !== 'all') {
            $query->where('project_type', $type);
        }

        if ($request->filled('degree_id')) {
            $degreeId = $request->integer('degree_id');
            $query->whereHas('student', fn ($q) => $q->where('degree_id', $degreeId));
        }

        if ($request->filled('q')) {
            $term = trim((string) $request->query('q'));
            $like = '%' . addcslashes($term, '%_\\') . '%';
            $query->where(function ($sub) use ($like) {
                $sub->where('title', 'like', $like)
                    ->orWhere('slug', 'like', $like)
                    ->orWhereHas('student', function ($sq) use ($like) {
                        $sq->where('firstname', 'like', $like)
                            ->orWhere('lastname', 'like', $like)
                            ->orWhere('email', 'like', $like);
                    });
            });
        }

        $counts = [
            'total'          => StudentDeployment::count(),
            'pending_review' => StudentDeployment::where('status', StudentDeployment::STATUS_PENDING)->count(),
            'published'      => StudentDeployment::where('status', StudentDeployment::STATUS_PUBLISHED)->count(),
            'rejected'       => StudentDeployment::where('status', StudentDeployment::STATUS_REJECTED)->count(),
            'suspended'      => StudentDeployment::where('status', StudentDeployment::STATUS_SUSPENDED)->count(),
        ];

        return response()->json([
            'data'           => $query->get(),
            'counts'         => $counts,
            'domain'         => (string) config('services.student_deploy.domain', 'takwa-projets.com'),
            'flask_driver'   => (string) config('services.student_deploy.flask_driver', 'mock'),
            'deploy_enabled' => AppSetting::isStudentDeployAccessEnabled(),
        ]);
    }

    /**
     * PATCH /api/teacher/student-projects/settings
     * CS Teacher or Admin locks/unlocks student access to Projets Web Élèves.
     */
    public function toggleStudentAccess(Request $request)
    {
        $data = $request->validate([
            'enabled' => ['sometimes', 'boolean'],
        ]);

        $current = AppSetting::isStudentDeployAccessEnabled();
        $next = array_key_exists('enabled', $data) ? (bool) $data['enabled'] : !$current;

        $setting = AppSetting::setBool(
            AppSetting::KEY_STUDENT_DEPLOY_ACCESS,
            $next,
            $request->user()?->id
        );

        return response()->json([
            'message'        => $next
                ? "Espace « Projets Web Élèves » déverrouillé pour les élèves d'informatique."
                : "Espace « Projets Web Élèves » verrouillé pour les élèves d'informatique.",
            'deploy_enabled' => $next,
            'updated_at'     => optional($setting->updated_at)->toIso8601String(),
        ]);
    }

    /**
     * GET /api/teacher/student-projects/{deployment}
     */
    public function show(StudentDeployment $deployment)
    {
        $deployment->load([
            'student:id,firstname,lastname,email,degree_id,group_id',
            'student.degree:id,name',
            'reviewer:id,firstname,lastname',
        ]);

        return response()->json(['data' => $deployment]);
    }

    /**
     * GET /api/teacher/student-projects/{deployment}/file?path=app.py
     */
    public function readFile(Request $request, StudentDeployment $deployment)
    {
        $rel = $this->validator->sanitizeRelativePath((string) $request->query('path', $deployment->entry_file));
        $absStaging = realpath(storage_path('app/' . ltrim((string) $deployment->staging_path, '/')));
        $target = $absStaging ? realpath($absStaging . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $rel)) : false;

        $absStagingPrefix = $absStaging ? (rtrim($absStaging, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR) : '';

        if (!$absStaging || !$target || !str_starts_with($target, $absStagingPrefix) || !File::isFile($target)) {
            return response()->json(['message' => 'Fichier introuvable dans la version soumise.'], 404);
        }

        if (filesize($target) > 512 * 1024) {
            return response()->json(['message' => 'Fichier trop volumineux pour la lecture texte.'], 422);
        }

        return response()->json([
            'path'    => $rel,
            'size'    => filesize($target),
            'content' => File::get($target),
        ]);
    }

    /**
     * GET /api/teacher/student-projects/{deployment}/preview/{path?}
     * Sandboxed visual preview of staged static websites BEFORE approval.
     */
    public function preview(StudentDeployment $deployment, ?string $path = null): Response
    {
        $rel = $path !== null && trim($path) !== ''
            ? $this->validator->sanitizeRelativePath($path)
            : $deployment->entry_file;

        $absStaging = realpath(storage_path('app/' . ltrim((string) $deployment->staging_path, '/')));
        $target = $absStaging ? realpath($absStaging . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $rel)) : false;

        $absStagingPrefix = $absStaging ? (rtrim($absStaging, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR) : '';

        if (!$absStaging || !$target || !str_starts_with($target, $absStagingPrefix) || !File::isFile($target)) {
            abort(404, 'Ressource introuvable.');
        }

        $ext = strtolower(pathinfo($target, PATHINFO_EXTENSION));
        $mime = self::PREVIEW_MIME[$ext] ?? 'application/octet-stream';

        return response(File::get($target), 200, [
            'Content-Type'            => $mime,
            'X-Content-Type-Options'  => 'nosniff',
            'X-Frame-Options'         => 'SAMEORIGIN',
            'Content-Security-Policy' => "sandbox allow-scripts; default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob: https:;",
            'Cache-Control'           => 'no-store, no-cache, must-revalidate',
        ]);
    }

    /**
     * POST /api/teacher/student-projects/{deployment}/ai-scan
     * Runs deterministic preflight checks + Gemini AI review before teacher approval.
     */
    public function aiScan(StudentDeployment $deployment)
    {
        $report = $this->aiAudit->auditAndSave($deployment);

        return response()->json([
            'message' => $report['ai_used']
                ? 'Audit IA Gemini + vérifications techniques terminé.'
                : 'Vérifications techniques automatiques terminées.',
            'report'  => $report,
            'data'    => $deployment->fresh([
                'student:id,firstname,lastname,email,degree_id,group_id',
                'student.degree:id,name',
                'reviewer:id,firstname,lastname',
            ]),
        ]);
    }

    /**
     * POST /api/teacher/student-projects/{deployment}/security-scan
     * Dedicated 2-Layer Server & Infrastructure Security Audit (Code + Nginx/Docker + Gemini AppSec)
     * with step-by-step teacher-to-student remediation guidance.
     */
    public function securityScan(StudentDeployment $deployment)
    {
        $report = $this->securityAudit->auditAndSave($deployment);

        return response()->json([
            'message' => $report['ai_used']
                ? 'Audit Sécurité Serveur (Code + Nginx/Docker + IA Gemini) terminé.'
                : 'Audit Sécurité Serveur (Scanner local + Infra Nginx/Docker) terminé.',
            'report'  => $report,
            'data'    => $deployment->fresh([
                'student:id,firstname,lastname,email,degree_id,group_id',
                'student.degree:id,name',
                'reviewer:id,firstname,lastname',
            ]),
        ]);
    }

    /**
     * POST /api/teacher/student-projects/{deployment}/approve
     */
    public function approve(Request $request, StudentDeployment $deployment)
    {
        $data = $request->validate([
            'review_feedback' => ['nullable', 'string', 'max:4000'],
        ]);

        $deployment->reviewed_by = $request->user()->id;
        $deployment->reviewed_at = now();
        $deployment->review_feedback = isset($data['review_feedback']) ? trim((string) $data['review_feedback']) : null;

        try {
            $published = $this->publisher->publish($deployment);
        } catch (\Throwable $e) {
            $deployment->runtime_status = 'error';
            $deployment->runtime_error = $e->getMessage();
            $deployment->save();

            return response()->json([
                'message' => $e->getMessage(),
            ], 422);
        }

        return response()->json([
            'message' => "Projet approuvé et publié en ligne sur {$published->live_url} !",
            'data'    => $published,
        ]);
    }

    /**
     * POST /api/teacher/student-projects/{deployment}/reject
     */
    public function reject(Request $request, StudentDeployment $deployment)
    {
        $data = $request->validate([
            'review_feedback' => ['required', 'string', 'min:3', 'max:4000'],
        ]);

        $deployment->reviewed_by = $request->user()->id;
        $deployment->reviewed_at = now();
        $deployment->review_feedback = trim($data['review_feedback']);

        // If previously published, take it offline when rejected
        if ($deployment->status === StudentDeployment::STATUS_PUBLISHED || $deployment->live_path) {
            $updated = $this->publisher->unpublish($deployment, StudentDeployment::STATUS_REJECTED);
        } else {
            $deployment->status = StudentDeployment::STATUS_REJECTED;
            $deployment->save();
            $updated = $deployment->fresh(['student:id,firstname,lastname,email,degree_id', 'student.degree:id,name', 'reviewer:id,firstname,lastname']);
        }

        return response()->json([
            'message' => "Demande de correction envoyée à l'élève.",
            'data'    => $updated,
        ]);
    }

    /**
     * POST /api/teacher/student-projects/{deployment}/suspend
     */
    public function suspend(Request $request, StudentDeployment $deployment)
    {
        $data = $request->validate([
            'review_feedback' => ['nullable', 'string', 'max:4000'],
        ]);

        $deployment->reviewed_by = $request->user()->id;
        $deployment->reviewed_at = now();
        if (!empty($data['review_feedback'])) {
            $deployment->review_feedback = trim($data['review_feedback']);
        }

        $updated = $this->publisher->unpublish($deployment, StudentDeployment::STATUS_SUSPENDED);

        return response()->json([
            'message' => "Site suspendu et retiré de {$updated->live_url}.",
            'data'    => $updated,
        ]);
    }

    /**
     * DELETE /api/teacher/student-projects/{deployment}
     */
    public function destroy(StudentDeployment $deployment)
    {
        $this->publisher->purgeFilesAndRuntime($deployment);
        $deployment->delete();
        $this->publisher->rebuildShowcase();

        return response()->json([
            'message' => 'Projet étudiant supprimé définitivement.',
        ]);
    }
}
