<?php

namespace App\Http\Controllers\Api\Lab;

use App\Http\Controllers\Controller;
use App\Http\Requests\Lab\StoreLabExperimentRequest;
use App\Http\Requests\Lab\UpdateLabExperimentRequest;
use App\Http\Resources\Lab\LabExperimentResource;
use App\Models\LabExperiment;
use Illuminate\Http\Request;

class LabExperimentController extends Controller
{
    /**
     * Browse E-Lab experiments catalog.
     * Admins see all (including inactive) + assignment counts; other roles see only active experiments.
     */
    public function index(Request $request)
    {
        $this->authorize('viewAny', LabExperiment::class);

        $user = $request->user();
        $isAdmin = $user->isAdminOrSuperAdmin();

        $query = LabExperiment::query()->orderBy('subject')->orderBy('title');

        if (!$isAdmin) {
            $query->active();
        } else {
            $query->withCount('assignments');
            if ($request->filled('is_active')) {
                $query->where('is_active', $request->boolean('is_active'));
            }
        }

        if ($request->filled('subject')) {
            $subject = strtolower(trim((string) $request->query('subject')));
            if (in_array($subject, LabExperiment::SUBJECTS, true)) {
                $query->forSubject($subject);
            }
        }

        if ($request->filled('difficulty_level')) {
            $diff = strtolower(trim((string) $request->query('difficulty_level')));
            if (in_array($diff, LabExperiment::DIFFICULTIES, true)) {
                $query->where('difficulty_level', $diff);
            }
        }

        if ($search = trim((string) $request->query('search', ''))) {
            $like = '%' . addcslashes($search, '%_\\') . '%';
            $query->where(function ($sub) use ($like) {
                $sub->where('title', 'like', $like)
                    ->orWhere('description', 'like', $like)
                    ->orWhere('simulation_type', 'like', $like);
            });
        }

        $perPage = max(1, min((int) $request->integer('per_page', 24), 100));

        return LabExperimentResource::collection($query->paginate($perPage));
    }

    /**
     * View single experiment details (for Sandbox/Free Explore or teacher preview).
     */
    public function show(LabExperiment $experiment)
    {
        $this->authorize('view', $experiment);

        return new LabExperimentResource($experiment);
    }

    /**
     * Admin: create a new E-Lab experiment.
     */
    public function store(StoreLabExperimentRequest $request)
    {
        $this->authorize('create', LabExperiment::class);

        $experiment = LabExperiment::create($request->validated());

        return (new LabExperimentResource($experiment))
            ->response()
            ->setStatusCode(201);
    }

    /**
     * Admin: update an E-Lab experiment.
     */
    public function update(UpdateLabExperimentRequest $request, LabExperiment $experiment)
    {
        $this->authorize('update', $experiment);

        $experiment->update($request->validated());

        return new LabExperimentResource($experiment->fresh());
    }

    /**
     * Admin: toggle `is_active` availability of a lab experiment.
     */
    public function toggle(Request $request, LabExperiment $experiment)
    {
        $this->authorize('toggle', $experiment);

        $nextState = $request->has('is_active')
            ? $request->boolean('is_active')
            : !$experiment->is_active;

        $experiment->update(['is_active' => $nextState]);

        return response()->json([
            'message' => $nextState ? 'Expérience activée.' : 'Expérience désactivée.',
            'data'    => new LabExperimentResource($experiment->fresh()),
        ]);
    }

    /**
     * Admin: delete an experiment.
     */
    public function destroy(LabExperiment $experiment)
    {
        $this->authorize('delete', $experiment);

        $experiment->delete();

        return response()->json(['message' => 'Expérience supprimée avec succès.']);
    }
}
