<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('student_deployments', function (Blueprint $table) {
            if (!Schema::hasColumn('student_deployments', 'security_status')) {
                $table->string('security_status', 24)->nullable()->after('ai_audited_at');
            }
            if (!Schema::hasColumn('student_deployments', 'security_score')) {
                $table->unsignedTinyInteger('security_score')->nullable()->after('security_status');
            }
            if (!Schema::hasColumn('student_deployments', 'security_report')) {
                $table->json('security_report')->nullable()->after('security_score');
            }
            if (!Schema::hasColumn('student_deployments', 'security_audited_at')) {
                $table->timestamp('security_audited_at')->nullable()->after('security_report');
            }
        });
    }

    public function down(): void
    {
        Schema::table('student_deployments', function (Blueprint $table) {
            $cols = array_filter(
                ['security_status', 'security_score', 'security_report', 'security_audited_at'],
                fn ($c) => Schema::hasColumn('student_deployments', $c)
            );
            if (!empty($cols)) {
                $table->dropColumn($cols);
            }
        });
    }
};
