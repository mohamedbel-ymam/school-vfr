<?php

namespace App\Services\StudentDeploy;

use App\Models\StudentDeployment;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\File;
use Illuminate\Validation\ValidationException;
use ZipArchive;

class ProjectArchiveValidator
{
    private const STATIC_EXTENSIONS = [
        'html', 'htm', 'css', 'js', 'mjs', 'json', 'svg', 'md', 'csv', 'xml', 'webmanifest',
        'png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'ico',
        'woff', 'woff2', 'ttf', 'txt', 'mp3', 'mp4', 'pdf',
    ];

    private const FLASK_EXTENSIONS = [
        'py', 'html', 'htm', 'css', 'js', 'mjs', 'json', 'txt', 'md', 'csv', 'xml',
        'svg', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'ico', 'woff', 'woff2', 'ttf',
    ];

    /**
     * Dev/virtualenv/IDE folders & files automatically stripped from student ZIP/folder uploads
     * so right-clicking a VS Code project folder works effortlessly.
     */
    private const IGNORED_SEGMENTS = [
        '.git', '.github', '.venv', 'venv', 'env', '__pycache__', '.vscode', '.idea',
        'node_modules', '.pytest_cache', '.mypy_cache', '__macosx',
    ];

    private const IGNORED_BASENAMES = [
        '.ds_store', 'thumbs.db', 'desktop.ini', '.gitignore', '.gitattributes',
        '.editorconfig', '.python-version', '.flake8',
    ];

    private const IGNORED_EXTENSIONS = [
        'pyc', 'pyo', 'pyd',
    ];

    private const ALWAYS_FORBIDDEN_EXTENSIONS = [
        'php', 'phtml', 'phar', 'sh', 'bash', 'zsh', 'bat', 'cmd', 'ps1',
        'exe', 'dll', 'so', 'dylib', 'cgi', 'pl', 'rb', 'htaccess', 'htpasswd',
        'env', 'sql', 'sqlite', 'pem', 'key', 'crt',
    ];

    /**
     * Patterns blocked in student Python Flask code to prevent host/sandbox escape attempts.
     */
    private const BLOCKED_PYTHON_PATTERNS = [
        '/\bsubprocess\b/i'           => 'Le module subprocess est interdit pour des raisons de sécurité.',
        '/\bos\s*\.\s*(system|popen|exec\w*|spawn\w*|fork|kill)\b/i' => 'Les appels système os.system/popen/exec sont interdits.',
        '/\bpty\b/i'                  => 'Le module pty est interdit.',
        '/\bctypes\b/i'               => 'Le module ctypes est interdit.',
        '/\bshutil\s*\.\s*rmtree\b/i' => 'shutil.rmtree est interdit dans les projets déployés.',
        '/\b__import__\s*\(\s*[\'"](os|subprocess|pty|socket|sys)[\'"]/i' => 'Import dynamique système interdit.',
    ];

    /**
     * Validate and stage a student project into `storage/app/student-deployments/staging/<userId>`.
     *
     * @param  array{archive?: ?UploadedFile, files?: UploadedFile[], paths?: string[], inline_files?: array<string, string>}  $input
     * @return array{staging_path: string, files_manifest: array<int, array{path:string,size:int}>, total_size_bytes: int, file_count: int, entry_file: string}
     */
    public function stageProject(int $userId, string $projectType, array $input): array
    {
        $maxBytes = (int) config(
            $projectType === StudentDeployment::TYPE_FLASK
                ? 'services.student_deploy.max_flask_mb'
                : 'services.student_deploy.max_static_mb',
            10
        ) * 1024 * 1024;
        $maxFiles = (int) config('services.student_deploy.max_files', 100);

        $collected = []; // relPath => binary/text content

        if (!empty($input['archive']) && $input['archive'] instanceof UploadedFile) {
            $collected = $this->extractZip($input['archive'], $maxFiles, $maxBytes);
        } elseif (!empty($input['files']) && is_array($input['files'])) {
            $paths = is_array($input['paths'] ?? null) ? $input['paths'] : [];
            $collected = $this->collectUploadedFiles($input['files'], $paths, $maxFiles, $maxBytes);
        } elseif (!empty($input['inline_files']) && is_array($input['inline_files'])) {
            $collected = $this->collectInlineFiles($input['inline_files'], $maxFiles, $maxBytes);
        } else {
            throw ValidationException::withMessages([
                'files' => ['Veuillez fournir une archive .zip, des fichiers ou du code à déployer.'],
            ]);
        }

        if (empty($collected)) {
            throw ValidationException::withMessages([
                'files' => ['Aucun fichier valide détecté dans votre projet.'],
            ]);
        }

        // Auto-unwrap a single top-level folder (e.g. "mon-site/index.html" -> "index.html")
        $collected = $this->unwrapSingleRootDirectory($collected);

        // Validate every path, extension, size, and code security rule
        $allowedExts = $projectType === StudentDeployment::TYPE_FLASK
            ? self::FLASK_EXTENSIONS
            : self::STATIC_EXTENSIONS;

        $totalBytes = 0;
        $manifest = [];

        foreach ($collected as $relPath => $content) {
            $cleanPath = $this->sanitizeRelativePath($relPath);
            $basename = basename($cleanPath);

            // Reject hidden dotfiles (.env, .htaccess, .git, etc.)
            foreach (explode('/', $cleanPath) as $segment) {
                if (str_starts_with($segment, '.')) {
                    throw ValidationException::withMessages([
                        'files' => ["Les fichiers ou dossiers cachés sont interdits : {$cleanPath}"],
                    ]);
                }
            }

            $ext = strtolower(pathinfo($basename, PATHINFO_EXTENSION));
            if ($ext === '' || in_array($ext, self::ALWAYS_FORBIDDEN_EXTENSIONS, true)) {
                throw ValidationException::withMessages([
                    'files' => ["Type de fichier interdit pour des raisons de sécurité : {$cleanPath}"],
                ]);
            }

            if (!in_array($ext, $allowedExts, true)) {
                $allowedStr = implode(', ', $allowedExts);
                throw ValidationException::withMessages([
                    'files' => ["Extension « .{$ext} » non autorisée pour ce type de projet ({$cleanPath}). Autorisées : {$allowedStr}."],
                ]);
            }

            $size = strlen($content);
            $totalBytes += $size;
            if ($totalBytes > $maxBytes) {
                $limitMb = (int) round($maxBytes / (1024 * 1024));
                throw ValidationException::withMessages([
                    'files' => ["La taille totale du projet dépasse la limite autorisée ({$limitMb} Mo)."],
                ]);
            }

            if ($projectType === StudentDeployment::TYPE_FLASK) {
                if ($ext === 'py') {
                    $this->auditPythonCode($cleanPath, $content);
                }
                if (strtolower($cleanPath) === 'requirements.txt') {
                    $this->auditRequirementsTxt($content);
                }
            }

            $manifest[] = [
                'path' => $cleanPath,
                'size' => $size,
            ];
        }

        // Verify required entry point
        $lowerPaths = array_change_key_case($collected, CASE_LOWER);
        if ($projectType === StudentDeployment::TYPE_STATIC) {
            $entryFile = isset($lowerPaths['index.html'])
                ? 'index.html'
                : (isset($lowerPaths['index.htm']) ? 'index.htm' : null);

            if (!$entryFile) {
                throw ValidationException::withMessages([
                    'files' => ["Un site Web statique doit contenir un fichier « index.html » à la racine du projet."],
                ]);
            }
        } else {
            if (!isset($lowerPaths['app.py'])) {
                throw ValidationException::withMessages([
                    'files' => ["Une application Python Flask doit contenir un fichier « app.py » à la racine du projet."],
                ]);
            }
            $entryFile = 'app.py';
            $appPyContent = (string) $lowerPaths['app.py'];
            if (!preg_match('/\bFlask\s*\(/', $appPyContent)) {
                throw ValidationException::withMessages([
                    'files' => ["Le fichier « app.py » doit instancier une application Flask (ex : app = Flask(__name__))."],
                ]);
            }
        }

        // Write cleanly to staging directory (atomic wipe + recreate)
        $relativeStaging = "student-deployments/staging/{$userId}";
        $absStaging = storage_path("app/{$relativeStaging}");

        if (File::exists($absStaging)) {
            File::deleteDirectory($absStaging);
        }
        File::makeDirectory($absStaging, 0755, true);

        foreach ($collected as $relPath => $content) {
            $cleanPath = $this->sanitizeRelativePath($relPath);
            $target = $absStaging . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $cleanPath);
            $dir = dirname($target);
            if (!File::isDirectory($dir)) {
                File::makeDirectory($dir, 0755, true);
            }
            file_put_contents($target, $content);
        }

        usort($manifest, fn ($a, $b) => strcmp($a['path'], $b['path']));

        return [
            'staging_path'     => $relativeStaging,
            'files_manifest'   => $manifest,
            'total_size_bytes' => $totalBytes,
            'file_count'       => count($manifest),
            'entry_file'       => $entryFile,
        ];
    }

    /**
     * @return array<string, string>
     */
    private function extractZip(UploadedFile $archive, int $maxFiles, int $maxBytes): array
    {
        if (!class_exists(ZipArchive::class)) {
            throw ValidationException::withMessages([
                'archive' => ['Extension PHP ZipArchive non disponible sur le serveur.'],
            ]);
        }

        $zip = new ZipArchive();
        if ($zip->open($archive->getRealPath()) !== true) {
            throw ValidationException::withMessages([
                'archive' => ['Impossible de lire cette archive .zip (fichier corrompu ou format invalide).'],
            ]);
        }

        $collected = [];
        $runningBytes = 0;

        try {
            for ($i = 0; $i < $zip->numFiles; $i++) {
                $stat = $zip->statIndex($i);
                if (!$stat) {
                    continue;
                }
                $rawName = str_replace('\\', '/', (string) $stat['name']);

                // Skip directories, virtualenvs (.venv/venv), .git, __pycache__, IDE junk
                if (str_ends_with($rawName, '/') || $this->shouldIgnorePath($rawName)) {
                    continue;
                }

                // Reject symlinks stored inside ZIP (POSIX symlink mode 0120000)
                $externalAttr = (int) ($stat['external_attributes'] ?? 0);
                $unixMode = ($externalAttr >> 16) & 0170000;
                if ($unixMode === 0120000) {
                    throw ValidationException::withMessages([
                        'archive' => ["Les liens symboliques dans les archives .zip sont interdits ({$rawName})."],
                    ]);
                }

                if (count($collected) >= $maxFiles) {
                    throw ValidationException::withMessages([
                        'archive' => ["Trop de fichiers dans l'archive (maximum {$maxFiles} fichiers)."],
                    ]);
                }

                // Stream entry in bounded 64KB chunks so forged ZIP headers / zip bombs cannot OOM PHP
                $stream = $zip->getStreamIndex($i);
                if ($stream === false) {
                    continue;
                }

                $content = '';
                while (!feof($stream)) {
                    $chunk = fread($stream, 65536);
                    if ($chunk === false) {
                        break;
                    }
                    $runningBytes += strlen($chunk);
                    if ($runningBytes > $maxBytes) {
                        fclose($stream);
                        $limitMb = (int) round($maxBytes / (1024 * 1024));
                        throw ValidationException::withMessages([
                            'archive' => ["L'archive décompressée dépasse la limite autorisée ({$limitMb} Mo)."],
                        ]);
                    }
                    $content .= $chunk;
                }
                fclose($stream);

                $cleanPath = $this->sanitizeRelativePath($rawName);
                $collected[$cleanPath] = $content;
            }
        } finally {
            $zip->close();
        }

        return $collected;
    }

    /**
     * @param  UploadedFile[]  $files
     * @param  string[]  $paths
     * @return array<string, string>
     */
    private function collectUploadedFiles(array $files, array $paths, int $maxFiles, int $maxBytes): array
    {
        if (count($files) > $maxFiles) {
            throw ValidationException::withMessages([
                'files' => ["Trop de fichiers sélectionnés (maximum {$maxFiles} fichiers)."],
            ]);
        }

        $collected = [];
        $runningBytes = 0;

        foreach ($files as $idx => $file) {
            if (!$file instanceof UploadedFile || !$file->isValid()) {
                continue;
            }
            $rawName = isset($paths[$idx]) && is_string($paths[$idx]) && trim($paths[$idx]) !== ''
                ? $paths[$idx]
                : $file->getClientOriginalName();

            if ($this->shouldIgnorePath($rawName)) {
                continue;
            }

            $cleanPath = $this->sanitizeRelativePath($rawName);
            $fileSize = (int) ($file->getSize() ?: 0);
            if (($runningBytes + $fileSize) > $maxBytes) {
                $limitMb = (int) round($maxBytes / (1024 * 1024));
                throw ValidationException::withMessages([
                    'files' => ["La taille totale dépasse la limite autorisée ({$limitMb} Mo)."],
                ]);
            }

            $content = file_get_contents($file->getRealPath());
            if ($content === false) {
                continue;
            }

            $runningBytes += strlen($content);
            if ($runningBytes > $maxBytes) {
                $limitMb = (int) round($maxBytes / (1024 * 1024));
                throw ValidationException::withMessages([
                    'files' => ["La taille totale dépasse la limite autorisée ({$limitMb} Mo)."],
                ]);
            }

            $collected[$cleanPath] = $content;
        }

        return $collected;
    }

    /**
     * @param  array<string, string>  $inlineFiles
     * @return array<string, string>
     */
    private function collectInlineFiles(array $inlineFiles, int $maxFiles, int $maxBytes): array
    {
        if (count($inlineFiles) > $maxFiles) {
            throw ValidationException::withMessages([
                'inline_files' => ["Trop de fichiers dans le projet (maximum {$maxFiles})."],
            ]);
        }

        $collected = [];
        $runningBytes = 0;

        foreach ($inlineFiles as $rawPath => $content) {
            if (!is_string($rawPath) || !is_string($content)) {
                continue;
            }
            $cleanPath = $this->sanitizeRelativePath($rawPath);
            $runningBytes += strlen($content);
            if ($runningBytes > $maxBytes) {
                $limitMb = (int) round($maxBytes / (1024 * 1024));
                throw ValidationException::withMessages([
                    'inline_files' => ["La taille totale dépasse la limite autorisée ({$limitMb} Mo)."],
                ]);
            }
            $collected[$cleanPath] = $content;
        }

        return $collected;
    }

    /**
     * Strict path traversal & Zip-Slip sanitizer.
     */
    public function sanitizeRelativePath(string $rawPath): string
    {
        $path = str_replace(["\\", "\0"], ['/', ''], trim($rawPath));
        $path = ltrim($path, '/');

        if ($path === '' || str_contains($path, '..')) {
            throw ValidationException::withMessages([
                'files' => ["Chemin de fichier invalide ou dangereux détecté : {$rawPath}"],
            ]);
        }

        $segments = array_values(array_filter(explode('/', $path), fn ($s) => $s !== '' && $s !== '.'));
        if (empty($segments)) {
            throw ValidationException::withMessages([
                'files' => ["Chemin de fichier vide détecté : {$rawPath}"],
            ]);
        }

        foreach ($segments as $seg) {
            if ($seg === '..' || preg_match('/[\x00-\x1F<>:"|?*]/', $seg)) {
                throw ValidationException::withMessages([
                    'files' => ["Caractère interdit dans le chemin du fichier : {$rawPath}"],
                ]);
            }
        }

        return implode('/', $segments);
    }

    /**
     * If all files share a single top-level directory (e.g. `my-site/index.html`, `my-site/style.css`),
     * strip that wrapper directory automatically.
     *
     * @param  array<string, string>  $collected
     * @return array<string, string>
     */
    private function unwrapSingleRootDirectory(array $collected): array
    {
        $paths = array_keys($collected);
        if (empty($paths)) {
            return $collected;
        }

        $firstSegments = [];
        foreach ($paths as $p) {
            if (!str_contains($p, '/')) {
                return $collected; // Already has root-level files
            }
            $firstSegments[] = explode('/', $p, 2)[0];
        }

        $uniqueRoots = array_unique($firstSegments);
        if (count($uniqueRoots) !== 1) {
            return $collected;
        }

        $prefix = reset($uniqueRoots) . '/';
        $unwrapped = [];
        foreach ($collected as $p => $content) {
            $unwrapped[substr($p, strlen($prefix))] = $content;
        }

        return $unwrapped;
    }

    private function auditPythonCode(string $path, string $content): void
    {
        foreach (self::BLOCKED_PYTHON_PATTERNS as $regex => $message) {
            if (preg_match($regex, $content)) {
                throw ValidationException::withMessages([
                    'files' => ["{$path} : {$message}"],
                ]);
            }
        }
    }

    private function shouldIgnorePath(string $rawPath): bool
    {
        $norm = str_replace('\\', '/', trim($rawPath));
        $segments = array_values(array_filter(explode('/', $norm), fn ($s) => $s !== '' && $s !== '.'));
        if (empty($segments)) {
            return true;
        }

        foreach ($segments as $seg) {
            if (in_array(strtolower($seg), self::IGNORED_SEGMENTS, true)) {
                return true;
            }
        }

        $base = strtolower(end($segments));
        if (in_array($base, self::IGNORED_BASENAMES, true)) {
            return true;
        }

        $ext = strtolower(pathinfo($base, PATHINFO_EXTENSION));
        if ($ext !== '' && in_array($ext, self::IGNORED_EXTENSIONS, true)) {
            return true;
        }

        return false;
    }

    private function auditRequirementsTxt(string $content): void
    {
        $lines = preg_split('/\r\n|\r|\n/', $content) ?: [];
        foreach ($lines as $rawLine) {
            $line = trim(preg_replace('/#.*$/', '', $rawLine) ?? '');
            if ($line === '') {
                continue;
            }
            // Block arbitrary pip flags, external URLs, VCS installs (e.g. git+https://, --extra-index-url)
            if (str_starts_with($line, '-') || str_contains($line, '://') || str_contains($line, 'git+')) {
                throw ValidationException::withMessages([
                    'files' => ["requirements.txt : options pip ou URLs externes interdites (« {$line} »)."],
                ]);
            }
        }
    }
}
