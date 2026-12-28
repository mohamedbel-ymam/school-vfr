<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('student_deployments', function (Blueprint $table) {
            $table->string('ai_verdict', 24)->nullable()->after('review_feedback'); // ready | warning | blocked
            $table->unsignedTinyInteger('ai_score')->nullable()->after('ai_verdict');
            $table->json('ai_report')->nullable()->after('ai_score');
            $table->timestamp('ai_audited_at')->nullable()->after('ai_report');
        });
    }

    public function down(): void
    {
        Schema::table('student_deployments', function (Blueprint $table) {
            $table->dropColumn(['ai_verdict', 'ai_score', 'ai_report', 'ai_audited_at']);
        });
    }
};
