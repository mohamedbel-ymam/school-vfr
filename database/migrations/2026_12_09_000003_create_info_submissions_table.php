<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('info_submissions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('exercise_id')->constrained('info_exercises')->cascadeOnDelete();
            $table->foreignId('student_id')->constrained('users')->cascadeOnDelete();
            $table->json('submitted_code');
            $table->boolean('passed_tests')->default(false);
            $table->decimal('score', 5, 2)->nullable();
            $table->text('teacher_feedback')->nullable();
            $table->timestamp('submitted_at')->nullable();
            $table->timestamps();

            $table->unique(['exercise_id', 'student_id'], 'uniq_info_sub_ex_student');
            $table->index('student_id', 'idx_info_sub_student');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('info_submissions');
    }
};
