<?php

namespace App\Services\Elab;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use RuntimeException;

class ElabFormulaScanService
{
    public const CONTEXT_ANALYSIS = 'analysis_function';
    public const CONTEXT_SPATIAL  = 'spatial_geometry';

    /**
     * Scan handwritten canvas/photo image OR natural keyboard text using Gemini 2.5 Flash
     * and return strict structured math data for the E-Lab core engine.
     *
     * @return array<string, mixed>
     */
    public function scan(
        string $context,
        string $mode,
        ?string $imageBase64 = null,
        ?string $mimeType = 'image/png',
        ?string $textInput = null
    ): array {
        $driver = strtolower(trim((string) config('services.smart_scan.driver', 'gemini')));
        if ($driver === 'mock') {
            return $this->mockResult($context, $textInput);
        }

        $apiKey = trim((string) config('services.smart_scan.gemini.api_key', ''));
        if ($apiKey === '') {
            throw new RuntimeException(
                "Clé API Gemini non configurée sur le serveur (GEMINI_API_KEY)."
            );
        }

        $model = (string) config('services.smart_scan.gemini.model', 'gemini-2.5-flash');
        $baseUrl = rtrim(
            (string) config('services.smart_scan.gemini.base_url', 'https://generativelanguage.googleapis.com/v1beta'),
            '/'
        );

        $prompt = $this->buildPrompt($context, $mode, $textInput);
        $parts = [['text' => $prompt]];

        if ($mode === 'handwriting' && $imageBase64 !== null && $imageBase64 !== '') {
            // Strip optional data URI prefix
            $cleanBase64 = preg_replace('/^data:image\/[a-zA-Z0-9.+-]+;base64,/', '', trim($imageBase64));
            $parts[] = [
                'inlineData' => [
                    'mimeType' => $mimeType ?: 'image/png',
                    'data'     => $cleanBase64,
                ],
            ];
        }

        $endpoint = "{$baseUrl}/models/{$model}:generateContent";

        $generationConfig = [
            'temperature'      => 0.1,
            'maxOutputTokens'  => 2048,
            'responseMimeType' => 'application/json',
        ];

        // Gemini 2.5 models spend output tokens on hidden thinking unless thinkingBudget is 0
        if (str_contains(strtolower($model), '2.5')) {
            $generationConfig['thinkingConfig'] = ['thinkingBudget' => 0];
        }

        try {
            $response = Http::timeout(25)
                ->withHeaders(['x-goog-api-key' => $apiKey])
                ->acceptJson()
                ->post($endpoint, [
                    'contents' => [
                        ['parts' => $parts],
                    ],
                    'generationConfig' => $generationConfig,
                ]);
        } catch (\Throwable $e) {
            Log::warning('[ELAB_FORMULA_SCAN] HTTP exception calling Gemini', [
                'error' => $e->getMessage(),
            ]);
            throw new RuntimeException(
                "Connexion au service IA Gemini impossible actuellement. Réessayez dans quelques secondes."
            );
        }

        if (!$response->successful()) {
            $apiErr = (string) data_get($response->json(), 'error.message', '');
            Log::warning('[ELAB_FORMULA_SCAN] Gemini HTTP error', [
                'status' => $response->status(),
                'model'  => $model,
                'body'   => mb_substr((string) $response->body(), 0, 500),
            ]);
            $detail = $apiErr !== '' ? " ({$apiErr})" : " (HTTP {$response->status()})";
            throw new RuntimeException(
                "Erreur du service IA Gemini{$detail}."
            );
        }

        // Collect all non-thought text parts (handles Gemini 2.5 multi-part responses safely)
        $rawParts = data_get($response->json(), 'candidates.0.content.parts', []);
        $rawText = '';
        if (is_array($rawParts)) {
            foreach ($rawParts as $part) {
                if (!empty($part['thought'])) {
                    continue;
                }
                if (isset($part['text']) && is_string($part['text'])) {
                    $rawText .= $part['text'];
                }
            }
        }

        $decoded = $this->decodeJson($rawText);

        if (!is_array($decoded)) {
            Log::warning('[ELAB_FORMULA_SCAN] Unparseable Gemini output', [
                'model' => $model,
                'raw'   => mb_substr($rawText, 0, 500),
            ]);
            throw new RuntimeException(
                "Impossible de lire clairement cette formule. Écrivez un peu plus grand et bien lisiblement."
            );
        }

        return $this->sanitizePayload($context, $decoded);
    }

    private function buildPrompt(string $context, string $mode, ?string $textInput): string
    {
        $sourceDesc = $mode === 'handwriting'
            ? "Une image manuscrite écrite au stylet sur tableau interactif (ou photo d'un cahier) par un enseignant ou un élève marocain de 2ème Année Bac."
            : "Un texte tapé librement au clavier par un élève ou un enseignant marocain : « " . trim((string) $textInput) . " ».";

        if ($context === self::CONTEXT_ANALYSIS) {
            return <<<PROMPT
Tu es un expert en mathématiques du Baccalauréat marocain (2ème Année Bac).
Source à analyser : {$sourceDesc}

Mission : traduis cette fonction mathématique en une expression exacte exécutable par notre parseur ASCII ET en LaTeX marocain propre.

RÈGLES STRICTES POUR "expression" (syntaxe obligatoire du socle) :
- Variable unique : x (en minuscule).
- Opérateurs autorisés : +, -, *, /, ^, parenthèses ( ).
- Fonctions autorisées : ln(...), log(...), exp(...), sqrt(...), abs(...), sin(...), cos(...), tan(...).
- Constantes : e, pi.
- Utilise le point décimal dans "expression" (ex: 0.5*x^2 - 1), jamais la virgule.
- Exemples valides : "(e^x - 1)/x", "x - 1 + ln(x)", "(2*x - 1)*e^x", "sqrt(x^2 + 1)/(x - 2)".
- Ne mets PAS "f(x) =" dans "expression", uniquement le membre de droite.
- Si l'utilisateur précise un intervalle [a ; b] (ex: "sur [0, 4]"), renseigne "bounds": [a, b], sinon null.

Retourne UNIQUEMENT un objet JSON valide de cette forme :
{
  "expression": "(e^x - 1)/x",
  "latex": "f(x) = \\\\dfrac{e^x - 1}{x}",
  "bounds": null,
  "explanation": "Brève confirmation en français (max 12 mots)"
}
PROMPT;
        }

        return <<<PROMPT
Tu es un expert en Géométrie dans l'espace du Baccalauréat marocain (2ème Année Bac).
Source à analyser : {$sourceDesc}

Mission : extrais les objets géométriques 3D écrits (vecteurs u, v, normal n, équation de plan ax + by + cz + d = 0, points A, B, C, vecteur directeur de droite lineDir, centre de sphère Omega et rayon sphereR).
- Pour un plan (P) : 2x - y + 3z - 5 = 0 => "n": [2, -1, 3], "planeD": -5.
- Si le plan est écrit 2x - y + 3z = 5 => "n": [2, -1, 3], "planeD": -5 (car ax + by + cz + d = 0).
- Pour une sphère (S) : (x - 1)^2 + (y + 2)^2 + z^2 = 9 => "omega": [1, -2, 0], "sphereR": 3.
- Laisse à null tout champ NON mentionné dans l'écriture.
- Renseigne "latex" avec la notation officielle marocaine (point-virgule dans les coordonnées, \\vec{u}, \\Omega, etc.).

Retourne UNIQUEMENT un objet JSON valide de cette forme :
{
  "latex": "(P) : 2x - y + 3z - 5 = 0",
  "explanation": "Brève confirmation en français (max 12 mots)",
  "u": null,
  "v": null,
  "n": [2, -1, 3],
  "planeD": -5,
  "pointA": null,
  "pointB": null,
  "pointC": null,
  "lineDir": null,
  "omega": null,
  "sphereR": null
}
PROMPT;
    }

    private function decodeJson(string $raw): ?array
    {
        $trimmed = trim($raw);
        if ($trimmed === '') return null;

        // Strip markdown code fences if present
        $trimmed = preg_replace('/^```(?:json)?\s*/i', '', $trimmed);
        $trimmed = preg_replace('/\s*```$/', '', (string) $trimmed);

        $decoded = json_decode((string) $trimmed, true);
        if (is_array($decoded)) {
            return $decoded;
        }

        // Fallback: extract first {...} block
        if (preg_match('/\{.*\}/s', (string) $trimmed, $m)) {
            $decoded = json_decode($m[0], true);
            if (is_array($decoded)) {
                return $decoded;
            }
        }

        return null;
    }

    /**
     * @param array<string, mixed> $decoded
     * @return array<string, mixed>
     */
    private function sanitizePayload(string $context, array $decoded): array
    {
        if ($context === self::CONTEXT_ANALYSIS) {
            $expr = trim((string) ($decoded['expression'] ?? ''));
            // Remove leading "f(x) =" or "y =" if Gemini included it
            $expr = (string) preg_replace('/^\s*(?:f\s*\(\s*x\s*\)|y)\s*=\s*/i', '', $expr);
            if ($expr === '') {
                throw new RuntimeException("Aucune fonction mathématique n'a été détectée.");
            }

            $bounds = null;
            if (
                isset($decoded['bounds']) &&
                is_array($decoded['bounds']) &&
                count($decoded['bounds']) === 2 &&
                is_numeric($decoded['bounds'][0]) &&
                is_numeric($decoded['bounds'][1])
            ) {
                $bounds = [(float) $decoded['bounds'][0], (float) $decoded['bounds'][1]];
            }

            return [
                'context'     => self::CONTEXT_ANALYSIS,
                'expression'  => mb_substr($expr, 0, 200),
                'latex'       => mb_substr(trim((string) ($decoded['latex'] ?? "f(x) = {$expr}")), 0, 400),
                'bounds'      => $bounds,
                'explanation' => mb_substr(trim((string) ($decoded['explanation'] ?? 'Formule reconnue.')), 0, 200),
            ];
        }

        $vec3 = static function ($val): ?array {
            if (!is_array($val) || count($val) !== 3) return null;
            if (!is_numeric($val[0]) || !is_numeric($val[1]) || !is_numeric($val[2])) return null;
            return [round((float) $val[0], 3), round((float) $val[1], 3), round((float) $val[2], 3)];
        };

        $spatial = [
            'u'       => $vec3($decoded['u'] ?? null),
            'v'       => $vec3($decoded['v'] ?? null),
            'n'       => $vec3($decoded['n'] ?? null),
            'planeD'  => isset($decoded['planeD']) && is_numeric($decoded['planeD']) ? round((float) $decoded['planeD'], 3) : null,
            'pointA'  => $vec3($decoded['pointA'] ?? null),
            'pointB'  => $vec3($decoded['pointB'] ?? null),
            'pointC'  => $vec3($decoded['pointC'] ?? null),
            'lineDir' => $vec3($decoded['lineDir'] ?? null),
            'omega'   => $vec3($decoded['omega'] ?? null),
            'sphereR' => isset($decoded['sphereR']) && is_numeric($decoded['sphereR']) && (float) $decoded['sphereR'] > 0
                ? round((float) $decoded['sphereR'], 3)
                : null,
        ];

        $hasAny = count(array_filter($spatial, fn ($v) => $v !== null)) > 0;
        if (!$hasAny) {
            throw new RuntimeException("Aucun objet géométrique 3D (point, vecteur, plan ou sphère) n'a été détecté.");
        }

        return [
            'context'     => self::CONTEXT_SPATIAL,
            'latex'       => mb_substr(trim((string) ($decoded['latex'] ?? '')), 0, 500),
            'explanation' => mb_substr(trim((string) ($decoded['explanation'] ?? 'Paramètres 3D reconnus.')), 0, 200),
            'spatial'     => $spatial,
        ];
    }

    /**
     * Deterministic mock output for automated tests (`SMART_SCAN_DRIVER=mock`).
     */
    private function mockResult(string $context, ?string $textInput): array
    {
        if ($context === self::CONTEXT_ANALYSIS) {
            $raw = trim((string) ($textInput ?? ''));
            $expr = $raw !== '' ? $raw : '(e^x - 1)/x';
            return [
                'context'     => self::CONTEXT_ANALYSIS,
                'expression'  => $expr,
                'latex'       => 'f(x) = ' . $expr,
                'bounds'      => null,
                'explanation' => 'Reconnaissance simulée (mode test).',
            ];
        }

        return [
            'context'     => self::CONTEXT_SPATIAL,
            'latex'       => '(P) : 2x - y + 3z - 5 = 0 \\;\\; ; \\;\\; A(1\\,;\\,2\\,;\\,-1)',
            'explanation' => 'Plan et point 3D reconnus (mode test).',
            'spatial'     => [
                'u'       => null,
                'v'       => null,
                'n'       => [2, -1, 3],
                'planeD'  => -5,
                'pointA'  => [1, 2, -1],
                'pointB'  => null,
                'pointC'  => null,
                'lineDir' => null,
                'omega'   => null,
                'sphereR' => null,
            ],
        ];
    }
}
