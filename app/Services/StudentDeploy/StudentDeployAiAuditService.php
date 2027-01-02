<?php

namespace App\Services\StudentDeploy;

use App\Models\StudentDeployment;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class StudentDeployAiAuditService
{
    public function __construct(
        private readonly ProjectPreflightAuditService $preflight,
    ) {
    }

    /**
     * Run deterministic preflight checks + Gemini AI code/security/readiness review
     * and persist the audit report on the StudentDeployment record.
     *
     * @return array<string, mixed>
     */
    public function auditAndSave(StudentDeployment $deployment): array
    {
        $preflight = $this->preflight->audit($deployment);
        $aiResult = $this->callGeminiAudit($deployment, $preflight);

        // Merge deterministic issues (authoritative) + Gemini AI insights (deduplicated)
        $mergedIssues = $preflight['issues'];
        if (!empty($aiResult['issues']) && is_array($aiResult['issues'])) {
            foreach ($aiResult['issues'] as $item) {
                if (!is_array($item) || empty($item['message'])) {
                    continue;
                }
                $sev = in_array(($item['severity'] ?? ''), ['error', 'warning', 'info'], true)
                    ? $item['severity']
                    : 'info';
                $mergedIssues[] = [
                    'severity' => $sev,
                    'file'     => (string) ($item['file'] ?? $deployment->entry_file),
                    'message'  => mb_substr((string) $item['message'], 0, 300),
                    'fix'      => mb_substr((string) ($item['fix'] ?? ''), 0, 300),
                ];
            }
        }

        // Never allow AI to override a deterministic blocking error or danger flag
        $verdict = $preflight['verdict'];
        if ($aiResult && in_array(($aiResult['verdict'] ?? ''), ['ready', 'warning', 'blocked'], true)) {
            $rank = ['ready' => 0, 'warning' => 1, 'blocked' => 2];
            if ($rank[$aiResult['verdict']] > $rank[$verdict]) {
                $verdict = $aiResult['verdict'];
            }
        }

        $securityStatus = $preflight['security_status'];
        if ($aiResult && in_array(($aiResult['security_status'] ?? ''), ['safe', 'caution', 'danger'], true)) {
            $secRank = ['safe' => 0, 'caution' => 1, 'danger' => 2];
            if ($secRank[$aiResult['security_status']] > $secRank[$securityStatus]) {
                $securityStatus = $aiResult['security_status'];
            }
        }

        $score = $preflight['score'];
        if ($aiResult && isset($aiResult['score']) && is_numeric($aiResult['score'])) {
            $aiScore = max(0, min(100, (int) $aiResult['score']));
            // Blend deterministic (50%) + AI (50%), capped if deterministic found hard errors
            $score = (int) round(($preflight['score'] + $aiScore) / 2);
            if ($preflight['verdict'] === 'blocked') {
                $score = min($score, 55);
            }
        }

        $summaryTeacher = $aiResult['summary_teacher'] ?? $this->fallbackTeacherSummary($verdict, $preflight);
        $summaryStudent = $aiResult['summary_student'] ?? $this->fallbackStudentSummary($verdict, $mergedIssues);

        $report = [
            'verdict'         => $verdict,
            'score'           => $score,
            'security_status' => $securityStatus,
            'ai_used'         => $aiResult !== null,
            'ai_model'        => $aiResult !== null ? (string) config('services.smart_scan.gemini.model', 'gemini-2.5-flash') : 'preflight-local',
            'summary_teacher' => (string) $summaryTeacher,
            'summary_student' => (string) $summaryStudent,
            'checks'          => $preflight['checks'],
            'issues'          => array_slice($mergedIssues, 0, 15),
            'audited_at'      => now()->toIso8601String(),
        ];

        $deployment->forceFill([
            'ai_verdict'    => $verdict,
            'ai_score'      => $score,
            'ai_report'     => $report,
            'ai_audited_at' => now(),
        ])->save();

        return $report;
    }

    /**
     * Call Gemini Vision/Text API (reusing GEMINI_API_KEY) for a structured French deployment audit.
     *
     * @param  array<string, mixed>  $preflight
     * @return array<string, mixed>|null
     */
    private function callGeminiAudit(StudentDeployment $deployment, array $preflight): ?array
    {
        $apiKey = trim((string) config('services.smart_scan.gemini.api_key', ''));
        if ($apiKey === '') {
            return null;
        }

        $model = (string) config('services.smart_scan.gemini.model', 'gemini-2.5-flash');
        $baseUrl = rtrim((string) config('services.smart_scan.gemini.base_url', 'https://generativelanguage.googleapis.com/v1beta'), '/');

        $codeSnapshot = $this->buildCodeSnapshot($deployment);
        $manifestJson = json_encode($deployment->files_manifest ?? [], JSON_UNESCAPED_UNICODE);
        $preflightJson = json_encode([
            'checks' => $preflight['checks'],
            'issues' => $preflight['issues'],
        ], JSON_UNESCAPED_UNICODE);

        $prompt = <<<PROMPT
Tu es un assistant pédagogique et expert en sécurité web pour un professeur d'informatique de lycée.
Un élève souhaite déployer son projet sur son sous-domaine personnel (*.takwa-projets.com).
Analyse ce projet ({$deployment->project_type}) intitulé "{$deployment->title}" avant que le professeur ne clique sur "Approuver & Publier".

Vérifie :
1. Si le projet va bien fonctionner en ligne (chemins CSS/JS/images, templates Flask, bugs bloquants).
2. La sécurité et le contenu approprié (pas de code malveillant, pas de secrets/mots de passe exposés, pas de contenu inapproprié).
3. La qualité pédagogique globale pour un élève collégien/lycéen.

Liste des fichiers (manifeste) :
{$manifestJson}

Résultats des tests automatiques déjà effectués :
{$preflightJson}

Extrait des fichiers sources du projet :
{$codeSnapshot}

Réponds UNIQUEMENT en JSON strict respectant exactement ce schéma :
{
  "verdict": "ready" | "warning" | "blocked",
  "score": 0 à 100,
  "security_status": "safe" | "caution" | "danger",
  "summary_teacher": "Résumé clair en 2 phrases maximum pour rassurer ou alerter le professeur avant publication.",
  "summary_student": "Message court, bienveillant et actionnable en français que le professeur peut envoyer à l'élève.",
  "issues": [
    {
      "severity": "error" | "warning" | "info",
      "file": "nom_du_fichier",
      "message": "Description simple du problème ou point d'amélioration",
      "fix": "Conseil concret pour corriger"
    }
  ]
}
PROMPT;

        try {
            $url = "{$baseUrl}/models/{$model}:generateContent";
            $response = Http::timeout(25)
                ->withHeaders(['x-goog-api-key' => $apiKey])
                ->acceptJson()
                ->post($url, [
                    'contents' => [[
                        'parts' => [['text' => $prompt]],
                    ]],
                    'generationConfig' => [
                        'temperature'      => 0.2,
                        'responseMimeType' => 'application/json',
                    ],
                ]);

            if (!$response->successful()) {
                Log::warning('[STUDENT_DEPLOY_AI] Gemini HTTP error', [
                    'status' => $response->status(),
                    'body'   => mb_substr($response->body(), 0, 250),
                ]);
                return null;
            }

            $text = (string) data_get($response->json(), 'candidates.0.content.parts.0.text', '');
            $text = trim(preg_replace('/^```(?:json)?\s*|\s*```$/m', '', $text) ?? $text);

            $decoded = json_decode($text, true);
            return is_array($decoded) ? $decoded : null;
        } catch (\Throwable $e) {
            Log::warning('[STUDENT_DEPLOY_AI] Exception calling Gemini', ['error' => $e->getMessage()]);
            return null;
        }
    }

    private function buildCodeSnapshot(StudentDeployment $deployment): string
    {
        $absStaging = storage_path('app/' . ltrim((string) $deployment->staging_path, '/'));
        if (!File::isDirectory($absStaging)) {
            return '(Aucun fichier lisible)';
        }

        $textExts = ['py', 'html', 'htm', 'css', 'js', 'mjs', 'json', 'txt', 'md'];
        $paths = collect($deployment->files_manifest ?? [])
            ->pluck('path')
            ->filter(fn ($p) => is_string($p) && in_array(strtolower(pathinfo($p, PATHINFO_EXTENSION)), $textExts, true))
            ->sortBy(function ($p) use ($deployment) {
                if ($p === $deployment->entry_file) return 0;
                if (str_ends_with(strtolower($p), '.py')) return 1;
                if (str_ends_with(strtolower($p), '.html')) return 2;
                if (str_ends_with(strtolower($p), '.css')) return 3;
                return 4;
            })
            ->take(10)
            ->values();

        $out = '';
        $budget = 22000;

        foreach ($paths as $rel) {
            $full = $absStaging . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $rel);
            if (!File::isFile($full)) {
                continue;
            }
            $raw = File::get($full);
            $snippet = mb_substr($raw, 0, min(4000, $budget));
            $out .= "\n--- FILE: {$rel} ---\n{$snippet}\n";
            $budget -= strlen($snippet);
            if ($budget <= 0) {
                break;
            }
        }

        return $out ?: '(Aucun fichier texte)';
    }

    private function fallbackTeacherSummary(string $verdict, array $preflight): string
    {
        $errCount = count(array_filter($preflight['issues'], fn ($i) => $i['severity'] === 'error'));
        $warnCount = count(array_filter($preflight['issues'], fn ($i) => $i['severity'] === 'warning'));

        if ($verdict === 'ready') {
            return 'Tous les contrôles techniques et de sécurité automatiques sont au vert : le projet est prêt à être publié en ligne.';
        }
        if ($verdict === 'warning') {
            return "{$warnCount} avertissement(s) mineur(s) détecté(s) mais aucune erreur bloquante. Vérifiez les détails ci-dessous avant publication.";
        }
        return "{$errCount} erreur(s) bloquante(s) détectée(s) (syntaxe, casse Linux ou sécurité). Il est conseillé de demander une correction à l'élève avant publication.";
    }

    private function fallbackStudentSummary(string $verdict, array $issues): string
    {
        if ($verdict === 'ready') {
            return 'Bravo ! Ton projet passe toutes les vérifications techniques et est prêt pour la mise en ligne.';
        }
        $top = array_slice($issues, 0, 3);
        $lines = array_map(fn ($i) => "• {$i['file']} : {$i['message']} ({$i['fix']})", $top);
        return "Merci de corriger ces points avant la mise en ligne :\n" . implode("\n", $lines);
    }
}
