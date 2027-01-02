<?php

namespace App\Http\Controllers\Api\StudentDeploy;

use App\Http\Controllers\Controller;
use App\Models\AppSetting;
use App\Models\StudentDeployment;
use App\Services\StudentDeploy\ProjectArchiveValidator;
use App\Services\StudentDeploy\StudentDeployAiAuditService;
use App\Services\StudentDeploy\StudentDeployPublisher;
use App\Services\StudentDeploy\StudentSlugService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\File;
use Illuminate\Validation\Rule;

class StudentDeployController extends Controller
{
    public function __construct(
        private readonly StudentSlugService $slugs,
        private readonly ProjectArchiveValidator $validator,
        private readonly StudentDeployPublisher $publisher,
        private readonly StudentDeployAiAuditService $aiAudit,
    ) {
    }

    /**
     * GET /api/student-projects/me
     */
    public function me(Request $request)
    {
        $student = $request->user();
        $deployment = StudentDeployment::query()
            ->where('user_id', $student->id)
            ->with(['reviewer:id,firstname,lastname'])
            ->first();

        $slug = $deployment?->slug ?? $this->slugs->resolveForStudent($student);
        $scheme = (string) config('services.student_deploy.scheme', 'https');
        $domain = ltrim((string) config('services.student_deploy.domain', 'takwa-projets.com'), '.');

        $lockedBecausePublished = $deployment !== null && $deployment->status === StudentDeployment::STATUS_PUBLISHED;

        return response()->json([
            'data'                     => $deployment,
            'deploy_enabled'           => AppSetting::isStudentDeployAccessEnabled(),
            'can_redeploy'             => !$lockedBecausePublished,
            'locked_because_published' => $lockedBecausePublished,
            'reserved_slug'            => $slug,
            'target_url'               => "{$scheme}://{$slug}.{$domain}",
            'limits'                   => [
                'max_static_mb' => (int) config('services.student_deploy.max_static_mb', 10),
                'max_flask_mb'  => (int) config('services.student_deploy.max_flask_mb', 15),
                'max_files'     => (int) config('services.student_deploy.max_files', 100),
            ],
        ]);
    }

    /**
     * POST /api/student-projects/deploy
     * Accepts:
     * - archive (.zip)
     * - files[] (+ optional paths[])
     * - inline_files (JSON object: { "index.html": "...", "style.css": "..." } or { "app.py": "..." })
     */
    public function deploy(Request $request)
    {
        if (!AppSetting::isStudentDeployAccessEnabled()) {
            return response()->json([
                'message' => "L'espace Projets Web Élèves est actuellement verrouillé par votre professeur d'informatique.",
                'error'   => 'student_deploy_locked',
            ], 403);
        }

        $validated = $request->validate([
            'title'        => ['required', 'string', 'min:2', 'max:160'],
            'description'  => ['nullable', 'string', 'max:1000'],
            'project_type' => ['required', Rule::in([StudentDeployment::TYPE_STATIC, StudentDeployment::TYPE_FLASK])],
            'source_mode'  => ['nullable', Rule::in(['upload', 'ide_publish'])],
            'archive'      => ['nullable', 'file', 'mimes:zip', 'max:51200'],
            'files'        => ['nullable', 'array', 'max:100'],
            'files.*'      => ['file', 'max:10240'],
            'paths'        => ['nullable', 'array'],
            'paths.*'      => ['nullable', 'string', 'max:255'],
            'inline_files' => ['nullable'],
        ]);

        $inlineFiles = null;
        if ($request->filled('inline_files')) {
            $rawInline = $request->input('inline_files');
            if (is_string($rawInline)) {
                $decoded = json_decode($rawInline, true);
                if (is_array($decoded)) {
                    $inlineFiles = $decoded;
                }
            } elseif (is_array($rawInline)) {
                $inlineFiles = $rawInline;
            }
        }

        $student = $request->user();
        $existing = StudentDeployment::where('user_id', $student->id)->first();

        // Strict rule: 1 deployed project per student. Once published, student cannot deploy another
        // project unless the Informatique teacher explicitly deletes the current published project.
        if ($existing && $existing->status === StudentDeployment::STATUS_PUBLISHED) {
            return response()->json([
                'message' => "Un seul projet déployé est autorisé par élève. Votre projet « {$existing->title} » est déjà publié en ligne sur {$existing->live_url}. Pour déployer un autre projet, demandez d'abord à votre professeur d'informatique de supprimer l'actuel.",
                'error'   => 'already_published_locked',
            ], 409);
        }

        $staged = $this->validator->stageProject(
            $student->id,
            $validated['project_type'],
            [
                'archive'      => $request->file('archive'),
                'files'        => $request->file('files', []),
                'paths'        => $request->input('paths', []),
                'inline_files' => $inlineFiles,
            ]
        );

        $slug = $existing?->slug ?? $this->slugs->resolveForStudent($student);

        if ($existing) {
            $existing->fill([
                'title'               => trim(strip_tags($validated['title'])),
                'description'         => isset($validated['description']) ? trim(strip_tags((string) $validated['description'])) : null,
                'project_type'        => $validated['project_type'],
                'source_mode'         => $validated['source_mode'] ?? ($inlineFiles ? 'ide_publish' : 'upload'),
                'status'              => StudentDeployment::STATUS_PENDING,
                'staging_path'        => $staged['staging_path'],
                'files_manifest'      => $staged['files_manifest'],
                'total_size_bytes'    => $staged['total_size_bytes'],
                'file_count'          => $staged['file_count'],
                'entry_file'          => $staged['entry_file'],
                'version'             => $existing->version + 1,
                'submitted_at'        => now(),
                'review_feedback'     => null,
                'ai_verdict'          => null,
                'ai_score'            => null,
                'ai_report'           => null,
                'ai_audited_at'       => null,
                'security_status'     => null,
                'security_score'      => null,
                'security_report'     => null,
                'security_audited_at' => null,
            ])->save();
            $deployment = $existing;
        } else {
            $deployment = StudentDeployment::create([
                'user_id'          => $student->id,
                'slug'             => $slug,
                'title'            => trim(strip_tags($validated['title'])),
                'description'      => isset($validated['description']) ? trim(strip_tags((string) $validated['description'])) : null,
                'project_type'     => $validated['project_type'],
                'source_mode'      => $validated['source_mode'] ?? ($inlineFiles ? 'ide_publish' : 'upload'),
                'status'           => StudentDeployment::STATUS_PENDING,
                'staging_path'     => $staged['staging_path'],
                'files_manifest'   => $staged['files_manifest'],
                'total_size_bytes' => $staged['total_size_bytes'],
                'file_count'       => $staged['file_count'],
                'entry_file'       => $staged['entry_file'],
                'runtime_status'   => 'stopped',
                'version'          => 1,
                'submitted_at'     => now(),
            ]);
        }

        return response()->json([
            'message' => "Projet envoyé pour validation ! Une fois approuvé par votre professeur, il sera en ligne sur {$deployment->live_url}.",
            'data'    => $deployment->fresh(['reviewer:id,firstname,lastname']),
        ], $existing ? 200 : 201);
    }

    /**
     * GET /api/student-projects/me/file?path=index.html
     */
    public function readFile(Request $request)
    {
        $deployment = StudentDeployment::where('user_id', $request->user()->id)->firstOrFail();
        $rel = $this->validator->sanitizeRelativePath((string) $request->query('path', $deployment->entry_file));

        $absStaging = realpath(storage_path('app/' . ltrim((string) $deployment->staging_path, '/')));
        $target = $absStaging ? realpath($absStaging . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $rel)) : false;

        $absStagingPrefix = $absStaging ? (rtrim($absStaging, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR) : '';

        if (!$absStaging || !$target || !str_starts_with($target, $absStagingPrefix) || !File::isFile($target)) {
            return response()->json(['message' => 'Fichier introuvable.'], 404);
        }

        if (filesize($target) > 512 * 1024) {
            return response()->json(['message' => 'Fichier trop volumineux pour l\'aperçu texte.'], 422);
        }

        return response()->json([
            'path'    => $rel,
            'content' => File::get($target),
        ]);
    }

    /**
     * POST /api/student-projects/me/ai-check
     * Allows the student to run Preflight + Gemini AI self-check on their staged project.
     */
    public function aiCheck(Request $request)
    {
        if (!AppSetting::isStudentDeployAccessEnabled()) {
            return response()->json([
                'message' => "L'espace Projets Web Élèves est actuellement verrouillé par votre professeur d'informatique.",
                'error'   => 'student_deploy_locked',
            ], 403);
        }

        $deployment = StudentDeployment::where('user_id', $request->user()->id)->firstOrFail();
        $report = $this->aiAudit->auditAndSave($deployment);

        return response()->json([
            'message' => $report['ai_used']
                ? 'Analyse IA et tests techniques terminés.'
                : 'Tests techniques automatiques terminés.',
            'report'  => $report,
            'data'    => $deployment->fresh(['reviewer:id,firstname,lastname']),
        ]);
    }

    /**
     * DELETE /api/student-projects/me
     */
    public function destroy(Request $request)
    {
        if (!AppSetting::isStudentDeployAccessEnabled()) {
            return response()->json([
                'message' => "L'espace Projets Web Élèves est actuellement verrouillé par votre professeur d'informatique.",
                'error'   => 'student_deploy_locked',
            ], 403);
        }

        $deployment = StudentDeployment::where('user_id', $request->user()->id)->first();
        if (!$deployment) {
            return response()->json(['message' => 'Aucun projet déployé trouvé.'], 404);
        }

        if ($deployment->status === StudentDeployment::STATUS_PUBLISHED) {
            return response()->json([
                'message' => "Un projet déjà validé et publié en ligne ne peut être supprimé que par votre professeur d'informatique.",
                'error'   => 'cannot_delete_published_project',
            ], 403);
        }

        $this->publisher->purgeFilesAndRuntime($deployment);
        $deployment->delete();
        $this->publisher->rebuildShowcase();

        return response()->json([
            'message' => 'Votre projet a été supprimé et retiré de la mise en ligne.',
        ]);
    }
}
