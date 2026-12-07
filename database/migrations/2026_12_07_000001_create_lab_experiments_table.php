<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('lab_experiments', function (Blueprint $table) {
            $table->id();
            $table->string('subject', 20); // physics | chemistry | math
            $table->string('title', 200);
            $table->string('slug', 200)->unique();
            $table->text('description');
            $table->string('difficulty_level', 30)->default('beginner'); // beginner | intermediate | advanced
            $table->string('simulation_type', 60);
            $table->json('default_parameters');
            $table->json('instructions');
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->index(['subject', 'is_active'], 'idx_lab_exp_subject_active');
            $table->index(['difficulty_level', 'is_active'], 'idx_lab_exp_diff_active');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('lab_experiments');
    }
};
