<?php

namespace App\Services\StudentDeploy;

use App\Models\StudentDeployment;
use App\Models\User;
use Illuminate\Support\Str;

class StudentSlugService
{
    /**
     * Subdomains that students can NEVER claim.
     */
    private const RESERVED = [
        'www', 'api', 'admin', 'mail', 'smtp', 'imap', 'pop', 'ftp',
        'ns1', 'ns2', 'dns', 'app', 'demo', 'showcase', 'deploy', 'static',
        'cdn', 'assets', 'media', 'status', 'takwa', 'root', 'system',
        'login', 'auth', 'portal', 'docs', 'help', 'support', 'test',
    ];

    public function resolveForStudent(User $student): string
    {
        $existing = StudentDeployment::where('user_id', $student->id)->value('slug');
        if (is_string($existing) && $existing !== '') {
            return $existing;
        }

        $raw = trim(($student->firstname ?? '') . ' ' . ($student->lastname ?? ''));
        $base = $this->sanitizeSlug($raw);

        if ($base === '' || in_array($base, self::RESERVED, true)) {
            $base = 'eleve-' . $student->id;
        }

        // Keep DNS label <= 50 chars to leave room for collision suffix
        $base = substr($base, 0, 48);
        $base = rtrim($base, '-') ?: ('eleve-' . $student->id);

        $candidate = $base;
        $suffix = 2;

        while (
            in_array($candidate, self::RESERVED, true)
            || StudentDeployment::where('slug', $candidate)->where('user_id', '!=', $student->id)->exists()
        ) {
            $candidate = substr($base, 0, 44) . '-' . $suffix;
            $suffix++;
        }

        return $candidate;
    }

    public function sanitizeSlug(string $value): string
    {
        $slug = Str::slug($value, '-');
        $slug = preg_replace('/[^a-z0-9-]+/', '', strtolower($slug)) ?? '';
        $slug = preg_replace('/-+/', '-', trim($slug, '-')) ?? '';

        return $slug;
    }
}
