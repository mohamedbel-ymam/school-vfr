<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('eligible_students_whitelist', function (Blueprint $table) {
            $table->id();
            $table->foreignId('period_id')->constrained('registration_periods')->cascadeOnDelete();
            $table->string('student_code', 60); // Massar / CNE / Matricule
            $table->string('last_name', 120);
            $table->string('first_name', 120);
            $table->foreignId('target_class_id')->nullable()->constrained('degrees')->nullOnDelete();
            $table->boolean('is_used')->default(false);
            $table->timestamps();

            $table->unique(['period_id', 'student_code'], 'uniq_whitelist_period_code');
            $table->index(['period_id', 'is_used'], 'idx_whitelist_period_used');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('eligible_students_whitelist');
    }
};
