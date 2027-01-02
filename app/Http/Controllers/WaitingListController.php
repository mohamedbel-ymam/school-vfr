<?php

namespace App\Http\Controllers;

use App\Imports\WaitingListImport;
use App\Models\WaitingListEntry;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Maatwebsite\Excel\Facades\Excel;

class WaitingListController extends Controller
{
    /**
     * Admin uploads Excel file and atomically refreshes the waiting list.
     */
    public function upload(Request $request)
    {
        $request->validate([
            'file' => ['required', 'file', 'mimes:xlsx,xls', 'max:5120'],
        ]);

        // Use DELETE inside a transaction (unlike TRUNCATE which commits implicitly in MySQL)
        // so a malformed Excel file rolls back cleanly without wiping the existing waiting list.
        DB::transaction(function () use ($request) {
            WaitingListEntry::query()->delete();
            Excel::import(new WaitingListImport, $request->file('file'));
        });

        return response()->json([
            'message' => 'Waiting list imported successfully.',
        ]);
    }

    /**
     * Public API: Return the ordered waiting list with explicit minimal columns.
     */
    public function publicList()
    {
        $list = WaitingListEntry::query()
            ->orderBy('order_index')
            ->get(['id', 'first_name', 'last_name', 'degree', 'order_index']);

        return response()->json($list);
    }

    /**
     * Admin API: Fetch waiting list.
     */
    public function index()
    {
        return WaitingListEntry::orderBy('order_index')->get();
    }

    public function clear()
    {
        WaitingListEntry::truncate();

        return response()->json([
            'message' => 'Liste d’attente supprimée avec succès.',
        ]);
    }
}
