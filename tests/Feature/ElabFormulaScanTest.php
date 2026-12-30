<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class ElabFormulaScanTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        config(['services.smart_scan.driver' => 'mock']);
        foreach (['superadmin', 'admin', 'teacher', 'student', 'parent', 'boursier'] as $r) {
            Role::findOrCreate($r);
        }
    }

    public function test_teacher_has_unlimited_ai_formula_scans_for_handwriting_and_spatial_geometry(): void
    {
        $teacher = User::factory()->create(['role' => 'teacher']);
        $teacher->assignRole('teacher');

        $this->actingAs($teacher)
            ->getJson('/api/elab/formula-scan/quota')
            ->assertOk()
            ->assertJsonPath('data.is_unlimited', true);

        // Run 6 consecutive scans -> teacher is never capped by the 5/day student quota
        for ($i = 0; $i < 6; $i++) {
            $this->actingAs($teacher)
                ->postJson('/api/elab/formula-scan', [
                    'context'      => 'analysis_function',
                    'mode'         => 'handwriting',
                    'image_base64' => 'data:image/png;base64,' . base64_encode('fake-png-bytes'),
                    'mime_type'    => 'image/png',
                ])
                ->assertOk()
                ->assertJsonPath('data.context', 'analysis_function')
                ->assertJsonPath('data.expression', '(e^x - 1)/x')
                ->assertJsonPath('quota.is_unlimited', true);
        }

        // Also test spatial geometry scanning
        $this->actingAs($teacher)
            ->postJson('/api/elab/formula-scan', [
                'context'    => 'spatial_geometry',
                'mode'       => 'keyboard',
                'text_input' => 'Plan 2x - y + 3z - 5 = 0 et point A(1 ; 2 ; -1)',
            ])
            ->assertOk()
            ->assertJsonPath('data.context', 'spatial_geometry')
            ->assertJsonPath('data.spatial.n', [2, -1, 3])
            ->assertJsonPath('data.spatial.planeD', -5)
            ->assertJsonPath('data.spatial.pointA', [1, 2, -1]);
    }

    public function test_student_is_limited_to_5_ai_formula_scans_per_day_and_parents_are_blocked(): void
    {
        $student = User::factory()->create(['role' => 'student']);
        $student->assignRole('student');

        $parent = User::factory()->create(['role' => 'parent']);
        $parent->assignRole('parent');

        // Parent cannot call AI scanner
        $this->actingAs($parent)
            ->postJson('/api/elab/formula-scan', [
                'context'    => 'analysis_function',
                'mode'       => 'keyboard',
                'text_input' => 'x^2 + 1',
            ])
            ->assertStatus(403);

        // Student starts with 5/5 remaining
        $this->actingAs($student)
            ->getJson('/api/elab/formula-scan/quota')
            ->assertOk()
            ->assertJsonPath('data.is_unlimited', false)
            ->assertJsonPath('data.daily_limit', 5)
            ->assertJsonPath('data.remaining_today', 5);

        // First 5 scans succeed
        for ($i = 1; $i <= 5; $i++) {
            $this->actingAs($student)
                ->postJson('/api/elab/formula-scan', [
                    'context'    => 'analysis_function',
                    'mode'       => 'keyboard',
                    'text_input' => "x^2 + {$i}",
                ])
                ->assertOk()
                ->assertJsonPath('quota.used_today', $i)
                ->assertJsonPath('quota.remaining_today', 5 - $i);
        }

        // 6th scan on the same day is blocked with 429
        $this->actingAs($student)
            ->postJson('/api/elab/formula-scan', [
                'context'    => 'analysis_function',
                'mode'       => 'keyboard',
                'text_input' => 'ln(x + 1)',
            ])
            ->assertStatus(429)
            ->assertJsonPath('quota.remaining_today', 0);
    }

    public function test_gemini_25_flash_multipart_response_with_thinking_budget_zero_parses_cleanly(): void
    {
        config([
            'services.smart_scan.driver'         => 'gemini',
            'services.smart_scan.gemini.api_key' => 'test-key-123',
            'services.smart_scan.gemini.model'   => 'gemini-2.5-flash',
        ]);

        Http::fake([
            'generativelanguage.googleapis.com/*' => Http::response([
                'candidates' => [[
                    'content' => [
                        'parts' => [
                            ['thought' => true, 'text' => 'internal reasoning'],
                            ['text' => json_encode([
                                'expression'  => 'sqrt(x^2 + 1)/(x - 2)',
                                'latex'       => 'f(x) = \\dfrac{\\sqrt{x^2 + 1}}{x - 2}',
                                'bounds'      => [-1, 5],
                                'explanation' => 'Quotient avec racine carrée',
                            ])],
                        ],
                    ],
                ]],
            ], 200),
        ]);

        $teacher = User::factory()->create(['role' => 'teacher']);
        $teacher->assignRole('teacher');

        $this->actingAs($teacher)
            ->postJson('/api/elab/formula-scan', [
                'context'      => 'analysis_function',
                'mode'         => 'handwriting',
                'image_base64' => 'data:image/png;base64,' . base64_encode('png-data'),
                'mime_type'    => 'image/png',
            ])
            ->assertOk()
            ->assertJsonPath('data.expression', 'sqrt(x^2 + 1)/(x - 2)')
            ->assertJsonPath('data.bounds', [-1, 5]);
    }
}
