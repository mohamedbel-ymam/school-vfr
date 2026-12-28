<?php

namespace App\Services\StudentDeploy;

use App\Models\StudentDeployment;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Process;

class ProjectPreflightAuditService
{
    /**
     * Packages preinstalled in `takwa-student-flask:latest` + common Python stdlib modules.
     */
    private const PYTHON_AVAILABLE_MODULES = [
        // Preinstalled in Dockerfile.base
        'flask', 'jinja2', 'werkzeug', 'itsdangerous', 'markupsafe', 'gunicorn',
        'markdown', 'pil', 'pillow', 'yaml', 'tabulate', 'click', 'blinker',
        // Python 3 standard library (common modules in school projects)
        'os', 'sys', 'math', 'random', 'json', 'csv', 'datetime', 'time', 're',
        'collections', 'itertools', 'functools', 'string', 'statistics', 'decimal',
        'fractions', 'uuid', 'hashlib', 'hmac', 'secrets', 'base64', 'urllib',
        'html', 'http', 'pathlib', 'sqlite3', 'typing', 'dataclasses', 'enum',
        'copy', 'io', 'abc', 'calendar', 'operator', 'bisect', 'heapq', 'queue',
        'textwrap', 'unicodedata', 'pprint', 'logging', 'warnings', 'traceback',
        'shutil', 'glob', 'tempfile', 'zipfile', 'tarfile', 'gzip', 'struct',
    ];

    /**
     * Run fast deterministic technical & security checks on a staged StudentDeployment.
     *
     * @return array{
     *   verdict: string,
     *   score: int,
     *   security_status: string,
     *   checks: array<int, array{label:string, status:string, detail:string}>,
     *   issues: array<int, array{severity:string, file:string, message:string, fix:string}>
     * }
     */
    public function audit(StudentDeployment $deployment): array
    {
        $absStaging = storage_path('app/' . ltrim((string) $deployment->staging_path, '/'));
        $checks = [];
        $issues = [];

        if (!File::isDirectory($absStaging)) {
            return [
                'verdict'         => 'blocked',
                'score'           => 0,
                'security_status' => 'caution',
                'checks'          => [[
                    'label'  => 'Dossier de staging',
                    'status' => 'fail',
                    'detail' => 'Dossier de fichiers introuvable sur le serveur.',
                ]],
                'issues'          => [[
                    'severity' => 'error',
                    'file'     => $deployment->entry_file ?: 'projet',
                    'message'  => 'Les fichiers soumis sont introuvables.',
                    'fix'      => "Demandez à l'élève de renvoyer son archive .zip.",
                ]],
            ];
        }

        $manifestPaths = collect($deployment->files_manifest ?? [])
            ->pluck('path')
            ->filter(fn ($p) => is_string($p) && $p !== '')
            ->values()
            ->all();

        $exactPathSet = array_flip($manifestPaths);
        $lowerPathMap = [];
        foreach ($manifestPaths as $p) {
            $lowerPathMap[strtolower($p)] = $p;
        }

        // 1. Entry file check
        $entryExists = isset($exactPathSet[$deployment->entry_file]);
        $checks[] = [
            'label'  => "Point d'entrée ({$deployment->entry_file})",
            'status' => $entryExists ? 'pass' : 'fail',
            'detail' => $entryExists
                ? "Fichier {$deployment->entry_file} détecté à la racine."
                : "Fichier {$deployment->entry_file} introuvable.",
        ];
        if (!$entryExists) {
            $issues[] = [
                'severity' => 'error',
                'file'     => $deployment->entry_file,
                'message'  => "Point d'entrée {$deployment->entry_file} manquant à la racine.",
                'fix'      => "Placez {$deployment->entry_file} directement à la racine du projet.",
            ];
        }

        // 2. HTML references & Linux case-sensitivity check
        $brokenLinks = 0;
        $caseMismatches = 0;
        foreach ($manifestPaths as $relPath) {
            $ext = strtolower(pathinfo($relPath, PATHINFO_EXTENSION));
            if (!in_array($ext, ['html', 'htm'], true)) {
                continue;
            }
            $full = $absStaging . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $relPath);
            if (!File::isFile($full) || filesize($full) > 512 * 1024) {
                continue;
            }
            $html = File::get($full);

            // Check relative src="..." and href="..."
            if (preg_match_all('/\b(?:src|href)\s*=\s*["\']([^"\']+)["\']/i', $html, $m)) {
                $baseDir = dirname($relPath);
                $baseDir = ($baseDir === '.' || $baseDir === '') ? '' : ($baseDir . '/');

                foreach ($m[1] as $ref) {
                    $refClean = trim($ref);
                    if (
                        $refClean === ''
                        || str_starts_with($refClean, '#')
                        || str_starts_with($refClean, '/')
                        || str_contains($refClean, '{{')
                        || str_contains($refClean, '{%')
                        || preg_match('/^(https?:|mailto:|tel:|data:|javascript:|blob:)/i', $refClean)
                    ) {
                        continue;
                    }

                    // Strip query string / hash
                    $refPath = preg_replace('/[?#].*$/', '', $refClean) ?? $refClean;
                    $candidate = $this->normalizeRelativeJoin($baseDir, $refPath);
                    if ($candidate === null) {
                        continue;
                    }

                    if (isset($exactPathSet[$candidate])) {
                        continue;
                    }

                    $lowerCand = strtolower($candidate);
                    if (isset($lowerPathMap[$lowerCand])) {
                        $caseMismatches++;
                        $actual = $lowerPathMap[$lowerCand];
                        $issues[] = [
                            'severity' => 'error',
                            'file'     => $relPath,
                            'message'  => "Problème de majuscules/minuscules (Linux) : « {$refClean} » ne correspond pas exactement à « {$actual} ».",
                            'fix'      => "Remplacez « {$refClean} » par la casse exacte « {$actual} » pour que la ressource s'affiche en ligne.",
                        ];
                    } else {
                        $brokenLinks++;
                        $issues[] = [
                            'severity' => 'warning',
                            'file'     => $relPath,
                            'message'  => "Fichier référencé introuvable dans le projet : « {$refClean} ».",
                            'fix'      => "Vérifiez le chemin ou ajoutez le fichier « {$refPath} » dans votre projet.",
                        ];
                    }
                }
            }
        }

        $checks[] = [
            'label'  => 'Liens & casse Linux (HTML/CSS/Images)',
            'status' => $caseMismatches > 0 ? 'fail' : ($brokenLinks > 0 ? 'warn' : 'pass'),
            'detail' => $caseMismatches > 0
                ? "{$caseMismatches} erreur(s) de casse Linux détectée(s)."
                : ($brokenLinks > 0 ? "{$brokenLinks} lien(s) relatif(s) manquant(s)." : 'Tous les chemins locaux sont cohérents.'),
        ];

        // 3. Python Flask specific checks (templates, imports, syntax)
        if ($deployment->project_type === StudentDeployment::TYPE_FLASK) {
            $localPyModules = collect($manifestPaths)
                ->filter(fn ($p) => str_ends_with(strtolower($p), '.py'))
                ->map(fn ($p) => strtolower(pathinfo(basename($p), PATHINFO_FILENAME)))
                ->all();
            $localPyDirs = collect($manifestPaths)
                ->filter(fn ($p) => str_contains($p, '/'))
                ->map(fn ($p) => strtolower(explode('/', $p, 2)[0]))
                ->unique()
                ->all();

            $availableMods = array_flip(array_merge(self::PYTHON_AVAILABLE_MODULES, $localPyModules, $localPyDirs));

            $missingTemplates = 0;
            $missingImports = 0;
            $syntaxErrors = 0;

            foreach ($manifestPaths as $relPath) {
                if (!str_ends_with(strtolower($relPath), '.py')) {
                    continue;
                }
                $full = $absStaging . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $relPath);
                if (!File::isFile($full) || filesize($full) > 512 * 1024) {
                    continue;
                }
                $code = File::get($full);

                // Check render_template("...") targets inside templates/
                if (preg_match_all('/\brender_template\s*\(\s*[\'"]([^\'"]+)[\'"]/', $code, $tm)) {
                    foreach ($tm[1] as $tpl) {
                        $tplPath = 'templates/' . ltrim($tpl, '/');
                        if (isset($exactPathSet[$tplPath])) {
                            continue;
                        }
                        $missingTemplates++;
                        $lowerTpl = strtolower($tplPath);
                        if (isset($lowerPathMap[$lowerTpl])) {
                            $issues[] = [
                                'severity' => 'error',
                                'file'     => $relPath,
                                'message'  => "Template Flask casse invalide : « {$tpl} » vs « {$lowerPathMap[$lowerTpl]} ».",
                                'fix'      => "Corrigez la casse dans render_template() pour correspondre exactement au nom du fichier.",
                            ];
                        } else {
                            $issues[] = [
                                'severity' => 'error',
                                'file'     => $relPath,
                                'message'  => "Template Flask introuvable : « {$tplPath} » appelé par render_template('{$tpl}').",
                                'fix'      => "Ajoutez le fichier « {$tplPath} » dans le dossier templates/.",
                            ];
                        }
                    }
                }

                // Check imported modules against preinstalled Flask image
                if (preg_match_all('/^\s*(?:import|from)\s+([a-zA-Z_][a-zA-Z0-9_]*)/m', $code, $im)) {
                    foreach (array_unique($im[1]) as $mod) {
                        $modLower = strtolower($mod);
                        if (!isset($availableMods[$modLower])) {
                            $missingImports++;
                            $issues[] = [
                                'severity' => 'warning',
                                'file'     => $relPath,
                                'message'  => "Module Python « {$mod} » non préinstallé dans le conteneur Flask standard.",
                                'fix'      => "Vérifiez si « {$mod} » est nécessaire ou remplacez-le par un module standard / préinstallé (flask, json, math, markdown, pillow).",
                            ];
                        }
                    }
                }

                // Fast Python syntax check if python3/python is installed on host
                $pyErr = $this->runPythonSyntaxCheck($full);
                if ($pyErr !== null) {
                    $syntaxErrors++;
                    $issues[] = [
                        'severity' => 'error',
                        'file'     => $relPath,
                        'message'  => "Erreur de syntaxe Python : {$pyErr}",
                        'fix'      => "Corrigez la syntaxe dans {$relPath} (parenthèses, deux-points ou indentation).",
                    ];
                }
            }

            $checks[] = [
                'label'  => 'Templates Flask (templates/)',
                'status' => $missingTemplates > 0 ? 'fail' : 'pass',
                'detail' => $missingTemplates > 0
                    ? "{$missingTemplates} template(s) manquant(s) ou mal nommé(s)."
                    : 'Tous les appels render_template() sont valides.',
            ];
            $checks[] = [
                'label'  => 'Syntaxe & imports Python',
                'status' => $syntaxErrors > 0 ? 'fail' : ($missingImports > 0 ? 'warn' : 'pass'),
                'detail' => $syntaxErrors > 0
                    ? "{$syntaxErrors} erreur(s) de syntaxe Python."
                    : ($missingImports > 0 ? "{$missingImports} import(s) externe(s) à vérifier." : 'Syntaxe et imports compatibles avec le conteneur Flask.'),
            ];
        }

        // 4. Security hygiene scan
        $securityHits = 0;
        $securityPatterns = [
            '/\bdocument\s*\.\s*cookie\b/i'             => 'Accès à document.cookie détecté.',
            '/\bopen\s*\(\s*[\'"]\/(etc|var|root|proc)/i' => 'Tentative de lecture d\'un chemin système sensible.',
            '/\b(AIza[0-9A-Za-z\-_]{30,}|sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,})\b/' => 'Clé API ou secret potentiel détecté dans le code.',
        ];

        foreach ($manifestPaths as $relPath) {
            $ext = strtolower(pathinfo($relPath, PATHINFO_EXTENSION));
            if (!in_array($ext, ['html', 'htm', 'js', 'mjs', 'py', 'json', 'txt'], true)) {
                continue;
            }
            $full = $absStaging . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $relPath);
            if (!File::isFile($full) || filesize($full) > 512 * 1024) {
                continue;
            }
            $content = File::get($full);
            foreach ($securityPatterns as $regex => $msg) {
                if (preg_match($regex, $content)) {
                    $securityHits++;
                    $issues[] = [
                        'severity' => 'error',
                        'file'     => $relPath,
                        'message'  => $msg,
                        'fix'      => "Retirez cet élément sensible avant publication publique sur takwa-projets.com.",
                    ];
                }
            }
        }

        $checks[] = [
            'label'  => 'Sécurité & confidentialité',
            'status' => $securityHits > 0 ? 'fail' : 'pass',
            'detail' => $securityHits > 0
                ? "{$securityHits} alerte(s) de sécurité détectée(s)."
                : 'Aucune faille évidente ni secret exposé.',
        ];

        // Compute deterministic score & verdict
        $errorCount = count(array_filter($issues, fn ($i) => $i['severity'] === 'error'));
        $warnCount  = count(array_filter($issues, fn ($i) => $i['severity'] === 'warning'));

        $score = max(0, min(100, 100 - ($errorCount * 22) - ($warnCount * 8)));
        $verdict = $errorCount > 0 ? 'blocked' : ($warnCount > 0 ? 'warning' : 'ready');
        $securityStatus = $securityHits > 0 ? 'danger' : ($warnCount > 0 ? 'caution' : 'safe');

        return [
            'verdict'         => $verdict,
            'score'           => $score,
            'security_status' => $securityStatus,
            'checks'          => $checks,
            'issues'          => $issues,
        ];
    }

    private function normalizeRelativeJoin(string $baseDir, string $rel): ?string
    {
        $combined = $baseDir . $rel;
        $parts = explode('/', str_replace('\\', '/', $combined));
        $stack = [];
        foreach ($parts as $p) {
            if ($p === '' || $p === '.') {
                continue;
            }
            if ($p === '..') {
                if (empty($stack)) {
                    return null;
                }
                array_pop($stack);
            } else {
                $stack[] = $p;
            }
        }
        return empty($stack) ? null : implode('/', $stack);
    }

    private function runPythonSyntaxCheck(string $absPath): ?string
    {
        static $pythonBin = false;
        if ($pythonBin === false) {
            $pythonBin = null;
            foreach (['python3', 'python'] as $candidate) {
                try {
                    $probe = Process::timeout(3)->run([$candidate, '--version']);
                    if ($probe->successful()) {
                        $pythonBin = $candidate;
                        break;
                    }
                } catch (\Throwable) {
                    // Ignore missing binary
                }
            }
        }

        if ($pythonBin === null) {
            return null;
        }

        try {
            $code = "import ast, sys; ast.parse(open(sys.argv[1], encoding='utf-8').read(), filename=sys.argv[1])";
            $res = Process::timeout(5)->run([$pythonBin, '-c', $code, $absPath]);
            if ($res->successful()) {
                return null;
            }
            $err = trim($res->errorOutput() ?: $res->output());
            $lines = array_values(array_filter(preg_split('/\r\n|\r|\n/', $err) ?: []));
            return mb_substr(end($lines) ?: 'Erreur de syntaxe', 0, 220);
        } catch (\Throwable) {
            return null;
        }
    }
}
