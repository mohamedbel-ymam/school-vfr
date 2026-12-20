<?php

namespace App\Http\Controllers\Api\Info;

use App\Http\Controllers\Controller;
use App\Models\InformatiqueLanguage;
use App\Services\Informatique\PistonExecutionService;
use App\Services\InformatiqueAccess;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use RuntimeException;

class InfoLanguageController extends Controller
{
    /**
     * List dynamic languages for the Espace Informatique editor.
     * - Students strictly see ONLY `is_active = true` languages.
     * - Informatique teachers & admins see all languages (or active only if `?active_only=1`).
     */
    public function index(Request $request): JsonResponse
    {
        $role = InformatiqueAccess::roleFor($request->user());
        $query = InformatiqueLanguage::query()->ordered();

        if ($role === 'student' || $request->boolean('active_only')) {
            $query->active();
        }

        return response()->json([
            'data' => $query->get(),
        ]);
    }

    /**
     * Informatique teacher / admin: add a new language.
     */
    public function store(Request $request): JsonResponse
    {
        $data = $this->validatePayload($request);

        $slug = !empty($data['slug'])
            ? Str::slug((string) $data['slug'])
            : Str::slug((string) $data['name']);

        if ($slug === '') {
            $slug = 'lang-' . Str::lower(Str::random(5));
        }

        if (InformatiqueLanguage::where('slug', $slug)->exists()) {
            return response()->json([
                'message' => "Un langage avec le slug « {$slug} » existe déjà.",
                'errors'  => ['slug' => ["Ce slug est déjà utilisé."]],
            ], 422);
        }

        $ext = trim((string) ($data['file_extension'] ?? '.txt'));
        if ($ext !== '' && !str_starts_with($ext, '.')) {
            $ext = '.' . $ext;
        }

        $nextOrder = $data['order_index'] ?? ((int) InformatiqueLanguage::max('order_index') + 1);

        $language = InformatiqueLanguage::create([
            'name'           => trim((string) $data['name']),
            'slug'           => $slug,
            'editor_mode'    => $data['editor_mode'] ?? 'text',
            'file_extension' => $ext ?: '.txt',
            'starter_code'   => $data['starter_code'] ?? '',
            'execution_mode' => $data['execution_mode'],
            'piston_runtime' => $data['execution_mode'] === InformatiqueLanguage::EXEC_PISTON_API
                ? (trim((string) ($data['piston_runtime'] ?? '')) ?: $slug)
                : null,
            'is_active'      => array_key_exists('is_active', $data) ? (bool) $data['is_active'] : true,
            'order_index'    => (int) $nextOrder,
        ]);

        return response()->json([
            'message' => "Langage « {$language->name} » ajouté avec succès.",
            'data'    => $language,
        ], 201);
    }

    /**
     * Informatique teacher / admin: update an existing language.
     */
    public function update(Request $request, InformatiqueLanguage $language): JsonResponse
    {
        $data = $this->validatePayload($request, $language);

        if (isset($data['name'])) {
            $data['name'] = trim((string) $data['name']);
        }
        if (isset($data['slug'])) {
            $data['slug'] = Str::slug((string) $data['slug']);
        }
        if (isset($data['file_extension'])) {
            $ext = trim((string) $data['file_extension']);
            $data['file_extension'] = $ext !== '' && !str_starts_with($ext, '.') ? '.' . $ext : ($ext ?: '.txt');
        }

        $nextMode = $data['execution_mode'] ?? $language->execution_mode;
        if ($nextMode !== InformatiqueLanguage::EXEC_PISTON_API) {
            $data['piston_runtime'] = null;
        } elseif (array_key_exists('piston_runtime', $data)) {
            $data['piston_runtime'] = trim((string) $data['piston_runtime']) ?: ($data['slug'] ?? $language->slug);
        }

        $language->update($data);

        return response()->json([
            'message' => "Langage « {$language->name} » mis à jour.",
            'data'    => $language->fresh(),
        ]);
    }

    /**
     * Informatique teacher / admin: 1-click activate/deactivate a language for students.
     */
    public function toggle(Request $request, InformatiqueLanguage $language): JsonResponse
    {
        $nextActive = $request->has('is_active')
            ? $request->boolean('is_active')
            : !$language->is_active;

        $language->forceFill(['is_active' => $nextActive])->save();

        return response()->json([
            'message' => $nextActive
                ? "Langage « {$language->name} » activé pour les élèves."
                : "Langage « {$language->name} » masqué pour les élèves.",
            'data'    => $language->fresh(),
        ]);
    }

    /**
     * Informatique teacher / admin: delete a language.
     */
    public function destroy(InformatiqueLanguage $language): JsonResponse
    {
        $name = $language->name;
        $language->delete();

        return response()->json([
            'message' => "Langage « {$name} » supprimé.",
        ]);
    }

    /**
     * Secure execution proxy (`POST /api/informatique/execute`) forwarding `piston_api` languages
     * (C, Java, Python, etc.) to Piston with a strict timeout.
     */
    public function execute(Request $request, PistonExecutionService $piston): JsonResponse
    {
        $data = $request->validate([
            'language_slug' => ['required', 'string', 'max:60'],
            'code'          => ['required', 'string', 'max:65536'],
            'stdin'         => ['nullable', 'string', 'max:4096'],
        ]);

        $slug = strtolower(trim((string) $data['language_slug']));
        $language = InformatiqueLanguage::where('slug', $slug)->first();

        if (!$language) {
            return response()->json([
                'message' => "Langage introuvable.",
            ], 404);
        }

        $role = InformatiqueAccess::roleFor($request->user());
        if ($role === 'student' && !$language->is_active) {
            return response()->json([
                'message' => "Ce langage est actuellement désactivé par le professeur.",
            ], 403);
        }

        if ($language->execution_mode !== InformatiqueLanguage::EXEC_PISTON_API) {
            return response()->json([
                'message' => "Ce langage n'utilise pas le moteur d'exécution distant (mode : {$language->execution_mode}).",
            ], 422);
        }

        try {
            $result = $piston->execute($language, (string) $data['code'], (string) ($data['stdin'] ?? ''));

            return response()->json([
                'data' => $result,
            ]);
        } catch (RuntimeException $e) {
            $status = in_array($e->getCode(), [429, 502, 504], true) ? $e->getCode() : 502;
            return response()->json([
                'message' => $e->getMessage(),
                'code'    => 'piston_execution_error',
            ], $status);
        }
    }

    protected function validatePayload(Request $request, ?InformatiqueLanguage $existing = null): array
    {
        $req = $existing ? ['sometimes', 'required'] : ['required'];

        return $request->validate([
            'name'           => [...$req, 'string', 'max:80'],
            'slug'           => [
                'nullable',
                'string',
                'max:60',
                'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/i',
                Rule::unique('informatique_languages', 'slug')->ignore($existing?->id),
            ],
            'editor_mode'    => [...$req, 'string', Rule::in(InformatiqueLanguage::EDITOR_MODES)],
            'file_extension' => [...$req, 'string', 'max:20'],
            'starter_code'   => ['nullable', 'string', 'max:30000'],
            'execution_mode' => [...$req, 'string', Rule::in(InformatiqueLanguage::EXECUTION_MODES)],
            'piston_runtime' => ['nullable', 'string', 'max:40'],
            'is_active'      => ['sometimes', 'boolean'],
            'order_index'    => ['nullable', 'integer', 'min:1', 'max:1000'],
        ]);
    }
}
