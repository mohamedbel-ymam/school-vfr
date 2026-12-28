<?php

namespace App\Http\Controllers\Api\StudentDeploy;

use App\Http\Controllers\Controller;
use App\Models\StudentDeployment;

class PublicStudentDeployController extends Controller
{
    /**
     * GET /api/public/student-projects
     * Public showcase feed — strictly exposes ONLY approved & published projects with zero PII.
     */
    public function index()
    {
        $projects = StudentDeployment::query()
            ->where('status', StudentDeployment::STATUS_PUBLISHED)
            ->with(['student:id,firstname,lastname,degree_id', 'student.degree:id,name'])
            ->orderByDesc('published_at')
            ->get()
            ->map(function (StudentDeployment $p) {
                $first = trim((string) ($p->student?->firstname ?? 'Élève'));
                $lastInitial = mb_substr(trim((string) ($p->student?->lastname ?? '')), 0, 1);

                return [
                    'id'           => $p->id,
                    'slug'         => $p->slug,
                    'title'        => $p->title,
                    'description'  => $p->description,
                    'project_type' => $p->project_type,
                    'live_url'     => $p->live_url,
                    'author_label' => $lastInitial !== '' ? "{$first} {$lastInitial}." : $first,
                    'degree_name'  => $p->student?->degree?->name,
                    'published_at' => optional($p->published_at)->toIso8601String(),
                ];
            });

        return response()->json([
            'domain' => (string) config('services.student_deploy.domain', 'takwa-projets.com'),
            'data'   => $projects,
        ]);
    }
}
