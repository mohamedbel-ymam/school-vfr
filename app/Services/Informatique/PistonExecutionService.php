<?php

namespace App\Services\Informatique;

use App\Models\InformatiqueLanguage;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class PistonExecutionService
{
    /**
     * Securely proxy code execution to a Piston API endpoint with strict timeouts.
     *
     * @return array{
     *   stdout: string,
     *   stderr: string,
     *   compile_output: string,
     *   exit_code: int,
     *   timed_out: bool,
     *   runtime: string,
     *   version: ?string
     * }
     */
    public function execute(InformatiqueLanguage $language, string $code, string $stdin = ''): array
    {
        $baseUrl = rtrim((string) config('services.piston.url', 'https://emkc.org/api/v2/piston'), '/');
        $timeout = max(3, min(30, (int) config('services.piston.timeout', 12)));
        $runTimeoutMs = max(1000, min(10000, (int) config('services.piston.run_timeout_ms', 5000)));
        $compileTimeoutMs = max(2000, min(15000, (int) config('services.piston.compile_timeout_ms', 10000)));
        $apiKey = config('services.piston.api_key');

        $runtime = trim((string) ($language->piston_runtime ?: $language->slug));
        if ($runtime === '') {
            throw new RuntimeException("Aucun runtime Piston n'est configuré pour ce langage.");
        }

        $filename = $this->resolveFilename($language);

        $request = Http::acceptJson()
            ->asJson()
            ->timeout($timeout)
            ->connectTimeout(min(5, $timeout));

        if (!empty($apiKey)) {
            $request = $request->withHeaders([
                'Authorization' => (string) $apiKey,
            ]);
        }

        try {
            $response = $request->post("{$baseUrl}/execute", [
                'language'        => $runtime,
                'version'         => '*',
                'files'           => [
                    [
                        'name'    => $filename,
                        'content' => $code,
                    ],
                ],
                'stdin'           => $stdin,
                'compile_timeout'      => $compileTimeoutMs,
                'run_timeout'          => $runTimeoutMs,
                'compile_memory_limit' => (int) config('services.piston.compile_memory_limit', 256 * 1024 * 1024),
                'run_memory_limit'     => (int) config('services.piston.run_memory_limit', 256 * 1024 * 1024),
            ]);
        } catch (ConnectionException $e) {
            throw new RuntimeException(
                "Le service d'exécution distant (Piston) est temporairement inaccessible ou a expiré.",
                504,
                $e
            );
        }

        if (!$response->successful()) {
            $remoteMsg = $response->json('message') ?: "Erreur Piston HTTP {$response->status()}.";
            throw new RuntimeException((string) $remoteMsg, $response->status() === 429 ? 429 : 502);
        }

        $payload = $response->json() ?? [];
        $compile = is_array($payload['compile'] ?? null) ? $payload['compile'] : [];
        $run     = is_array($payload['run'] ?? null) ? $payload['run'] : [];

        $compileOut = trim((string) (($compile['stderr'] ?? '') ?: ($compile['output'] ?? '')));
        $stdout     = (string) ($run['stdout'] ?? '');
        $stderr     = (string) ($run['stderr'] ?? '');
        $exitCode   = (int) ($run['code'] ?? ($compile['code'] ?? 0));
        $signal     = (string) ($run['signal'] ?? '');
        $timedOut   = strtoupper($signal) === 'SIGKILL' || str_contains(strtolower($stderr), 'timed out');

        return [
            'stdout'         => $stdout,
            'stderr'         => $stderr,
            'compile_output' => $compileOut,
            'exit_code'      => $exitCode,
            'timed_out'      => $timedOut,
            'runtime'        => (string) ($payload['language'] ?? $runtime),
            'version'        => isset($payload['version']) ? (string) $payload['version'] : null,
        ];
    }

    protected function resolveFilename(InformatiqueLanguage $language): string
    {
        $ext = trim((string) ($language->file_extension ?: '.txt'));
        if (!str_starts_with($ext, '.')) {
            $ext = '.' . $ext;
        }

        if (strtolower($ext) === '.java') {
            return 'Main.java';
        }

        return 'main' . $ext;
    }
}
