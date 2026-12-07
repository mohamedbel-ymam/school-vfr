<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreDisbursementRequest;
use App\Models\BoursierProfile;
use App\Models\ScholarshipDisbursement;
use Illuminate\Http\Request;

class DisbursementController extends Controller
{
    public function __construct()
    {
        $this->middleware(['auth:sanctum', 'role:admin|superadmin']);
    }

    public function pay(Request $r, BoursierProfile $boursier, ScholarshipDisbursement $disb)
    {
        abort_unless((int) $disb->boursier_profile_id === (int) $boursier->id, 404);

        $validated = $r->validate([
            'payment_method' => ['nullable', 'string', 'max:100'],
            'note'           => ['nullable', 'string', 'max:500'],
        ]);

        $disb->update([
            'paid_at'        => now(),
            'payment_method' => $validated['payment_method'] ?? 'cash',
            'note'           => $validated['note'] ?? null,
        ]);

        return response()->json($disb);
    }

    public function createOne(StoreDisbursementRequest $r, BoursierProfile $boursier)
    {
        $validated = $r->validated();
        $disb = $boursier->disbursements()->create(array_merge(['amount' => 3000], $validated));
        return response()->json($disb, 201);
    }
}
