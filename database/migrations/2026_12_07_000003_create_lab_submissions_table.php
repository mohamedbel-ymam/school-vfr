<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('lab_submissions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('assignment_id')
                ->constrained('lab_assignments')
                ->cascadeOnDelete();
            $table->foreignId('student_id')
                ->constrained('users')
                ->cascadeOnDelete();
            $table->json('recorded_data')->nullable();
            $table->text('student_conclusion')->nullable();
            $table->decimal('score', 6, 2)->nullable();
            $table->text('teacher_feedback')->nullable();
            $table->string('status', 20)->default('in_progress'); // in_progress | submitted | graded
            $table->timestamp('submitted_at')->nullable();
            $table->timestamps();

            $table->unique(['assignment_id', 'student_id'], 'uq_lab_sub_assignment_student');
            $table->index(['student_id', 'status'], 'idx_lab_sub_student_status');
            $table->index(['assignment_id', 'status'], 'idx_lab_sub_assignment_status');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('lab_submissions');
    }
};
