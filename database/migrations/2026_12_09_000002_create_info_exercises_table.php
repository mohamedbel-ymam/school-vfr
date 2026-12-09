<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('info_exercises', function (Blueprint $table) {
            $table->id();
            $table->foreignId('lesson_id')->constrained('info_lessons')->cascadeOnDelete();
            $table->string('title', 200);
            $table->text('instructions_md');
            $table->json('starter_code');
            $table->json('expected_output_or_tests');
            $table->decimal('points', 5, 2)->default(20.00);
            $table->timestamp('due_date')->nullable();
            $table->timestamps();

            $table->index('lesson_id', 'idx_info_exercises_lesson');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('info_exercises');
    }
};
