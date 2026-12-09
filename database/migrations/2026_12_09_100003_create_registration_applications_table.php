<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('registration_applications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('period_id')->constrained('registration_periods')->cascadeOnDelete();
            $table->string('reference_number', 40)->unique(); // INS-2026-XXXX
            $table->string('student_code', 60);
            $table->string('first_name', 120);
            $table->string('last_name', 120);
            $table->date('date_of_birth');
            $table->enum('gender', ['m', 'f']);
            $table->string('email', 190);
            $table->string('phone', 50)->nullable();
            $table->string('address', 255)->nullable();
            $table->foreignId('requested_class_id')->constrained('degrees')->restrictOnDelete();
            $table->string('parent_first_name', 120);
            $table->string('parent_last_name', 120);
            $table->string('parent_email', 190);
            $table->string('parent_phone', 50);
            $table->json('documents')->nullable(); // Private storage paths [{label, path, original_name, mime, size}]
            $table->string('status', 20)->default('pending'); // pending | approved | rejected
            $table->text('admin_notes')->nullable();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->timestamps();

            $table->index(['period_id', 'status'], 'idx_reg_app_period_status');
            $table->index(['period_id', 'student_code'], 'idx_reg_app_period_code');
            $table->index('requested_class_id', 'idx_reg_app_class');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('registration_applications');
    }
};
