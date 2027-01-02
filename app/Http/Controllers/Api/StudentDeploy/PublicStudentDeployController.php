<?php

namespace App\Http\Controllers\Api\StudentDeploy;

use App\Http\Controllers\Controller;
use App\Models\StudentDeployment;

class PublicStudentDeployController extends Controller
{
    /**
     * GET /api/staff/student-projects/showcase
     * Private showcase gallery — strictly Informatique Teacher & Admins ONLY (no other teachers, public, students or parents).
     */
    public function index()
    {
        $projects = StudentDeployment::query()
            ->where('status', StudentDeployment::STATUS_PUBLISHED)
            ->with(['student:id,firstname,lastname,degree_id', 'student.degree:id,name'])
            ->orderByDesc('published_at')
            ->get()
            ->map(function (StudentDeployment $p) {
                $fullName = trim(($p->student?->firstname ?? '') . ' ' . ($p->student?->lastname ?? '')) ?: 'Élève';

                return [
                    'id'           => $p->id,
                    'slug'         => $p->slug,
                    'title'        => $p->title,
                    'description'  => $p->description,
                    'project_type' => $p->project_type,
                    'live_url'     => $p->live_url,
                    'author_label' => $fullName,
                    'degree_name'  => $p->student?->degree?->name,
                    'ai_verdict'   => $p->ai_verdict,
                    'ai_score'     => $p->ai_score,
                    'published_at' => optional($p->published_at)->toIso8601String(),
                ];
            });

        return response()->json([
            'domain' => (string) config('services.student_deploy.domain', 'takwa-projets.com'),
            'data'   => $projects,
        ]);
    }
}
