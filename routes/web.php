<?php

use App\Http\Controllers\Attendance\AttendanceSheetController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Web Routes
|--------------------------------------------------------------------------
*/
Route::get('/', fn () => response()->json([
    'app'    => 'TakwaEtablissement API',
    'status' => 'ok',
]));

// Authenticated admin-only browser downloads/views of attendance sheets
Route::middleware(['web', 'auth', 'role:admin|superadmin'])->group(function () {
    Route::get('/attendances/weekly-sheet/pdf', [AttendanceSheetController::class, 'generateWeeklyPdf']);
    Route::get('/attendance/weekly-sheet/pdf',  [AttendanceSheetController::class, 'generateWeeklyPdf']);
});
