<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('info_session_enrollments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('allowed_student_id')->constrained('allowed_students')->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('access_code_id')->nullable()->constrained('info_access_codes')->nullOnDelete();
            $table->string('first_name', 120);
            $table->string('last_name', 120);
            $table->string('email', 190);
            $table->string('phone', 50);
            $table->foreignId('degree_id')->constrained('degrees')->restrictOnDelete();
            $table->string('parent_name', 200);
            $table->string('parent_email', 190);
            $table->foreignId('assigned_group_id')->nullable()->constrained('groups')->nullOnDelete();
            $table->string('status', 20)->default('pending'); // pending | approved | rejected
            $table->text('admin_notes')->nullable();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->timestamps();

            $table->index(['status', 'degree_id'], 'idx_info_enroll_status_degree');
            $table->index(['allowed_student_id', 'status'], 'idx_info_enroll_allowed_status');
            $table->index('email', 'idx_info_enroll_email');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('info_session_enrollments');
    }
};
