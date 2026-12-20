<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasColumn('users', 'has_informatique_access')) {
            Schema::table('users', function (Blueprint $table) {
                $table->boolean('has_informatique_access')
                    ->default(false)
                    ->index()
                    ->after('academy_restricted');
            });
        }

        // Backfill: grant Informatique access to already-approved Informatique session students
        if (Schema::hasTable('info_session_enrollments')) {
            $approvedStudentIds = DB::table('info_session_enrollments')
                ->where('status', 'approved')
                ->whereNotNull('user_id')
                ->pluck('user_id')
                ->unique()
                ->all();

            if (!empty($approvedStudentIds)) {
                DB::table('users')
                    ->whereIn('id', $approvedStudentIds)
                    ->update(['has_informatique_access' => true]);
            }
        }

        // Backfill: grant Informatique access to teachers explicitly linked to an Informatique subject
        if (Schema::hasTable('subjects')) {
            $infoSubjectIds = DB::table('subjects')
                ->where(function ($q) {
                    $q->whereRaw('LOWER(name) LIKE ?', ['%informatique%'])
                        ->orWhereRaw('LOWER(name) LIKE ?', ['%computer%'])
                        ->orWhereRaw('LOWER(code) IN (?, ?, ?, ?, ?)', ['info', 'inf', 'nsi', 'snt', 'cs']);
                })
                ->pluck('id')
                ->all();

            if (!empty($infoSubjectIds)) {
                DB::table('users')
                    ->whereIn('subject_id', $infoSubjectIds)
                    ->update(['has_informatique_access' => true]);
            }
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('users', 'has_informatique_access')) {
            Schema::table('users', function (Blueprint $table) {
                $table->dropIndex(['has_informatique_access']);
                $table->dropColumn('has_informatique_access');
            });
        }
    }
};
