<?php

namespace App\Services\StudentDeploy;

use App\Models\StudentDeployment;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Process;
use RuntimeException;

class StudentDeployPublisher
{
    public function sitesRoot(): string
    {
        return rtrim((string) config('services.student_deploy.sites_root', storage_path('app/student-deployments/live')), '/\\');
    }

    public function showcaseDir(): string
    {
        $configured = trim((string) config('services.student_deploy.showcase_dir', ''));
        return $configured !== ''
            ? rtrim($configured, '/\\')
            : $this->sitesRoot() . DIRECTORY_SEPARATOR . 'showcase';
    }

    /**
     * Publish an approved deployment onto the live student sites directory (and Docker container for Flask).
     */
    public function publish(StudentDeployment $deployment): StudentDeployment
    {
        $absStaging = storage_path('app/' . ltrim((string) $deployment->staging_path, '/'));
        if (!File::isDirectory($absStaging)) {
            throw new RuntimeException("Le dossier de prévisualisation (staging) est introuvable. Demandez à l'élève de redéployer.");
        }

        $slug = $this->assertSafeSlug($deployment->slug);
        $sitesRoot = $this->sitesRoot();
        if (!File::isDirectory($sitesRoot)) {
            File::makeDirectory($sitesRoot, 0755, true);
        }

        $liveDir = $sitesRoot . DIRECTORY_SEPARATOR . $slug;
        $tmpDir = $sitesRoot . DIRECTORY_SEPARATOR . ".tmp-{$slug}-" . uniqid();

        File::copyDirectory($absStaging, $tmpDir);

        // Atomic directory swap (or safe replace on Windows/cross-mount)
        if (File::exists($liveDir)) {
            File::deleteDirectory($liveDir);
        }
        if (!@rename($tmpDir, $liveDir)) {
            File::copyDirectory($tmpDir, $liveDir);
            File::deleteDirectory($tmpDir);
        }

        $deployment->live_path = $liveDir;

        if ($deployment->project_type === StudentDeployment::TYPE_FLASK) {
            $port = $deployment->assigned_port ?: $this->allocateFlaskPort();
            $containerName = "takwa-flask-{$slug}";
            $deployment->assigned_port = $port;
            $deployment->container_name = $containerName;

            $this->deployFlaskRuntime($slug, $port, $liveDir);
            $deployment->runtime_status = 'running';
            $deployment->runtime_error = null;
        } else {
            // If switching from Flask back to static web, tear down old Flask container cleanly
            if ($deployment->container_name || $deployment->assigned_port) {
                $this->stopFlaskRuntime($slug);
                $deployment->container_name = null;
                $deployment->assigned_port = null;
            }
            $deployment->runtime_status = 'static';
            $deployment->runtime_error = null;
        }

        $deployment->status = StudentDeployment::STATUS_PUBLISHED;
        $deployment->published_at = now();
        $deployment->save();

        $this->rebuildShowcase();

        return $deployment->fresh(['student:id,firstname,lastname,email,degree_id', 'student.degree:id,name', 'reviewer:id,firstname,lastname']);
    }

    /**
     * Take a published deployment offline (removes live files and stops any Flask container).
     */
    public function unpublish(StudentDeployment $deployment, string $newStatus = StudentDeployment::STATUS_SUSPENDED): StudentDeployment
    {
        $slug = $this->assertSafeSlug($deployment->slug);

        if ($deployment->project_type === StudentDeployment::TYPE_FLASK || $deployment->container_name) {
            $this->stopFlaskRuntime($slug);
        }

        $liveDir = $this->sitesRoot() . DIRECTORY_SEPARATOR . $slug;
        if (File::exists($liveDir)) {
            File::deleteDirectory($liveDir);
        }

        $deployment->status = $newStatus;
        $deployment->runtime_status = 'stopped';
        $deployment->live_path = null;
        $deployment->save();

        $this->rebuildShowcase();

        return $deployment->fresh(['student:id,firstname,lastname,email,degree_id', 'student.degree:id,name', 'reviewer:id,firstname,lastname']);
    }

    /**
     * Fully remove live files, staging files, and Flask container before DB delete.
     */
    public function purgeFilesAndRuntime(StudentDeployment $deployment): void
    {
        $slug = $this->assertSafeSlug($deployment->slug);

        if ($deployment->project_type === StudentDeployment::TYPE_FLASK || $deployment->container_name) {
            $this->stopFlaskRuntime($slug);
        }

        $liveDir = $this->sitesRoot() . DIRECTORY_SEPARATOR . $slug;
        if (File::exists($liveDir)) {
            File::deleteDirectory($liveDir);
        }

        if ($deployment->staging_path) {
            $absStaging = storage_path('app/' . ltrim((string) $deployment->staging_path, '/'));
            if (File::exists($absStaging)) {
                File::deleteDirectory($absStaging);
            }
        }
    }

    /**
     * Allocate a unique loopback port for a Flask container within [flask_port_min..flask_port_max].
     */
    public function allocateFlaskPort(): int
    {
        $min = (int) config('services.student_deploy.flask_port_min', 20001);
        $max = (int) config('services.student_deploy.flask_port_max', 20250);

        return DB::transaction(function () use ($min, $max) {
            $used = StudentDeployment::query()
                ->whereNotNull('assigned_port')
                ->lockForUpdate()
                ->pluck('assigned_port')
                ->map(fn ($p) => (int) $p)
                ->all();

            $usedMap = array_flip($used);
            for ($port = $min; $port <= $max; $port++) {
                if (!isset($usedMap[$port])) {
                    return $port;
                }
            }

            throw new RuntimeException('Aucun port Flask disponible dans la plage configurée.');
        });
    }

    private function deployFlaskRuntime(string $slug, int $port, string $liveDir): void
    {
        $driver = (string) config('services.student_deploy.flask_driver', 'mock');
        if ($driver !== 'docker') {
            Log::info('[STUDENT_DEPLOY:MOCK_FLASK] Flask deployment simulated in mock driver', [
                'slug'     => $slug,
                'port'     => $port,
                'live_dir' => $liveDir,
            ]);
            return;
        }

        $ctl = (string) config('services.student_deploy.ctl_script', '/usr/local/bin/takwa-student-deploy-ctl');
        $result = Process::timeout(90)->run(['sudo', $ctl, 'deploy-flask', $slug, (string) $port]);

        if (!$result->successful()) {
            $err = trim($result->errorOutput() ?: $result->output());
            Log::error('[STUDENT_DEPLOY:DOCKER_ERROR] Failed to start student Flask container', [
                'slug'  => $slug,
                'port'  => $port,
                'error' => $err,
            ]);
            throw new RuntimeException('Échec du déploiement Docker Flask : ' . mb_substr($err, 0, 300));
        }
    }

    private function stopFlaskRuntime(string $slug): void
    {
        $driver = (string) config('services.student_deploy.flask_driver', 'mock');
        if ($driver !== 'docker') {
            return;
        }

        $ctl = (string) config('services.student_deploy.ctl_script', '/usr/local/bin/takwa-student-deploy-ctl');
        $result = Process::timeout(30)->run(['sudo', $ctl, 'stop-flask', $slug]);
        if (!$result->successful()) {
            Log::warning('[STUDENT_DEPLOY:STOP_FLASK_WARN]', [
                'slug'  => $slug,
                'error' => trim($result->errorOutput() ?: $result->output()),
            ]);
        }
    }

    /**
     * Rebuild the public showcase landing page served at https://takwa-projets.com.
     */
    public function rebuildShowcase(): void
    {
        try {
            $showcaseDir = $this->showcaseDir();
            if (!File::isDirectory($showcaseDir)) {
                File::makeDirectory($showcaseDir, 0755, true);
            }

            $projects = StudentDeployment::query()
                ->where('status', StudentDeployment::STATUS_PUBLISHED)
                ->with(['student:id,firstname,lastname,degree_id', 'student.degree:id,name'])
                ->orderByDesc('published_at')
                ->get();

            $domain = e((string) config('services.student_deploy.domain', 'takwa-projets.com'));
            $cardsHtml = '';

            foreach ($projects as $p) {
                $title = e($p->title);
                $desc = e($p->description ?: 'Projet réalisé au club informatique de l\'Établissement Takwa.');
                $author = e(trim(($p->student?->firstname ?? 'Élève') . ' ' . mb_substr((string) ($p->student?->lastname ?? ''), 0, 1) . '.'));
                $degree = e($p->student?->degree?->name ?? 'Informatique');
                $url = e($p->live_url);
                $badge = $p->project_type === StudentDeployment::TYPE_FLASK ? 'Python Flask' : 'HTML / CSS / JS';
                $badgeCls = $p->project_type === StudentDeployment::TYPE_FLASK
                    ? 'background:#0284c722;color:#38bdf8;border:1px solid #38bdf844;'
                    : 'background:#4f46e522;color:#a5b4fc;border:1px solid #818cf844;';

                $cardsHtml .= <<<HTML
                <a class="card" href="{$url}" target="_blank" rel="noopener noreferrer">
                  <div class="card-top">
                    <span class="badge" style="{$badgeCls}">{$badge}</span>
                    <span class="degree">{$degree}</span>
                  </div>
                  <h3>{$title}</h3>
                  <p>{$desc}</p>
                  <div class="card-footer">
                    <span>Par <strong>{$author}</strong></span>
                    <span class="visit">Ouvrir &rarr;</span>
                  </div>
                </a>
                HTML;
            }

            if ($cardsHtml === '') {
                $cardsHtml = '<div class="empty">Les premiers projets validés des élèves apparaîtront bientôt ici.</div>';
            }

            $count = $projects->count();
            $year = date('Y');

            $html = <<<HTML
<!doctype html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Vitrine des Projets Élèves — {$domain}</title>
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; background: radial-gradient(circle at top, #1e1b4b, #020617 55%); color: #f8fafc; min-height: 100vh; }
    .wrap { max-width: 1120px; margin: 0 auto; padding: 48px 20px 64px; }
    header { text-align: center; margin-bottom: 40px; }
    .pill { display: inline-block; padding: 6px 14px; border-radius: 999px; background: #4f46e522; border: 1px solid #6366f144; color: #a5b4fc; font-size: 12px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
    h1 { font-size: clamp(28px, 4vw, 44px); margin: 14px 0 10px; font-weight: 800; }
    .sub { color: #94a3b8; max-width: 640px; margin: 0 auto; font-size: 15px; line-height: 1.6; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 18px; }
    .card { display: flex; flex-direction: column; text-decoration: none; color: inherit; background: #0f172acc; border: 1px solid #1e293b; border-radius: 18px; padding: 20px; transition: transform .18s ease, border-color .18s ease; }
    .card:hover { transform: translateY(-3px); border-color: #6366f1; }
    .card-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 12px; }
    .badge { font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 999px; }
    .degree { font-size: 11px; color: #94a3b8; }
    h3 { margin: 0 0 8px; font-size: 18px; font-weight: 700; color: #fff; }
    p { margin: 0 0 18px; font-size: 13px; color: #94a3b8; line-height: 1.5; flex: 1; }
    .card-footer { display: flex; justify-content: space-between; align-items: center; font-size: 12px; color: #cbd5e1; border-top: 1px solid #1e293b; padding-top: 12px; }
    .visit { color: #818cf8; font-weight: 700; }
    .empty { grid-column: 1 / -1; text-align: center; padding: 48px 24px; border: 1px dashed #334155; border-radius: 18px; color: #94a3b8; }
    footer { text-align: center; margin-top: 48px; font-size: 12px; color: #64748b; }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <span class="pill">Établissement Takwa • Club Informatique</span>
      <h1>Projets Web &amp; Python des Élèves</h1>
      <p class="sub">{$count} projet(s) validé(s) par les enseignants et hébergé(s) sur des sous-domaines isolés <strong>*.{$domain}</strong>.</p>
    </header>
    <main class="grid">
      {$cardsHtml}
    </main>
    <footer>&copy; {$year} Établissement Takwa — Espace Projets Étudiants ({$domain})</footer>
  </div>
</body>
</html>
HTML;

            file_put_contents($showcaseDir . DIRECTORY_SEPARATOR . 'index.html', $html);
        } catch (\Throwable $e) {
            Log::warning('[STUDENT_DEPLOY:SHOWCASE_REBUILD_WARN]', ['error' => $e->getMessage()]);
        }
    }

    private function assertSafeSlug(string $slug): string
    {
        if (!preg_match('/^[a-z0-9][a-z0-9-]{0,61}[a-z0-9]?$/', $slug)) {
            throw new RuntimeException("Slug étudiant invalide : {$slug}");
        }
        return $slug;
    }
}
