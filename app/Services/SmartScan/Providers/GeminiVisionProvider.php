<?php

namespace App\Services\SmartScan\Providers;

use App\Services\SmartScan\Contracts\VisionProviderInterface;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use RuntimeException;

class GeminiVisionProvider implements VisionProviderInterface
{
    public function name(): string
    {
        return 'gemini';
    }

    public function extract(
        string $binaryContent,
        string $mimeType,
        string $prompt,
        array $jsonSchema,
        array $options = []
    ): array {
        $apiKey  = trim((string) config('services.smart_scan.gemini.api_key', ''));
        $model   = trim((string) config('services.smart_scan.gemini.model', 'gemini-2.5-flash'));
        $baseUrl = rtrim((string) config('services.smart_scan.gemini.base_url', 'https://generativelanguage.googleapis.com/v1beta'), '/');
        $timeout = max(10, (int) config('services.smart_scan.timeout', 45));

        if ($apiKey === '') {
            throw new RuntimeException(
                "Clé API Gemini manquante (GEMINI_API_KEY). Configurez-la dans .env ou activez SMART_SCAN_DRIVER=mock pour tester sans API externe."
            );
        }

        $endpoint = "{$baseUrl}/models/{$model}:generateContent";

        $payload = [
            'contents' => [
                [
                    'role'  => 'user',
                    'parts' => [
                        ['text' => $prompt],
                        [
                            'inline_data' => [
                                'mime_type' => $mimeType,
                                'data'      => base64_encode($binaryContent),
                            ],
                        ],
                    ],
                ],
            ],
            'generationConfig' => [
                'temperature'      => 0.1,
                'responseMimeType' => 'application/json',
                'responseSchema'   => $jsonSchema,
            ],
        ];

        $response = Http::timeout($timeout)
            ->acceptJson()
            ->withHeaders([
                'x-goog-api-key' => $apiKey,
            ])
            ->post($endpoint, $payload);

        if (!$response->successful()) {
            $status = $response->status();
            $errMsg = data_get($response->json(), 'error.message') ?? $response->body();

            Log::warning('SmartScan Gemini API error', [
                'status'        => $status,
                'model'         => $model,
                'document_type' => $options['document_type'] ?? null,
                'error'         => mb_substr((string) $errMsg, 0, 500),
            ]);

            if ($status === 429) {
                throw new RuntimeException("Quota de l'API Vision temporairement atteint. Réessayez dans quelques instants.");
            }
            if ($status === 401 || $status === 403) {
                throw new RuntimeException("Authentification refusée par l'API Gemini. Vérifiez GEMINI_API_KEY.");
            }

            throw new RuntimeException("L'analyse Vision a échoué (HTTP {$status}). Vérifiez la qualité du document et réessayez.");
        }

        $rawText = (string) data_get($response->json(), 'candidates.0.content.parts.0.text', '');
        $rawText = trim($rawText);

        // Strip accidental markdown fences if present
        if (str_starts_with($rawText, '```')) {
            $rawText = preg_replace('/^```(?:json)?\s*|\s*```$/i', '', $rawText) ?? $rawText;
            $rawText = trim($rawText);
        }

        if ($rawText === '') {
            throw new RuntimeException("L'API Vision n'a retourné aucune donnée exploitable pour ce document.");
        }

        $decoded = json_decode($rawText, true);
        if (!is_array($decoded)) {
            Log::warning('SmartScan Gemini returned invalid JSON', [
                'snippet' => mb_substr($rawText, 0, 400),
            ]);
            throw new RuntimeException("Réponse JSON invalide retournée par l'API Vision.");
        }

        return $decoded;
    }
}
