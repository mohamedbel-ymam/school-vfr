<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('lab_assignments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('experiment_id')
                ->constrained('lab_experiments')
                ->cascadeOnDelete();
            // Integrates directly with existing school classes (`degrees` table)
            $table->foreignId('class_id')
                ->constrained('degrees')
                ->cascadeOnDelete();
            $table->foreignId('teacher_id')
                ->constrained('users')
                ->cascadeOnDelete();
            $table->string('title', 200);
            $table->json('custom_parameters')->nullable();
            $table->timestamp('due_date')->nullable();
            $table->decimal('max_score', 6, 2)->default(20.00);
            $table->timestamps();

            $table->index(['class_id', 'due_date'], 'idx_lab_assign_class_due');
            $table->index(['teacher_id', 'created_at'], 'idx_lab_assign_teacher_created');
            $table->index(['experiment_id', 'class_id'], 'idx_lab_assign_exp_class');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('lab_assignments');
    }
};
