<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('academy_help_resources', function (Blueprint $table) {
            $table->id();
            $table->foreignId('academy_session_id')
                ->nullable()
                ->constrained('academy_sessions')
                ->cascadeOnDelete();
            $table->foreignId('academy_session_task_id')
                ->nullable()
                ->constrained('academy_session_tasks')
                ->cascadeOnDelete();
            $table->enum('type', ['debug_guide', 'task_hint']);
            $table->unsignedTinyInteger('level')->default(1); // 1, 2, 3 progressive order for task_hint
            $table->string('title', 200);
            $table->text('content'); // Markdown with code blocks (strictly hidden from student until unlocked)
            $table->unsignedInteger('xp_cost')->default(10);
            $table->unsignedInteger('order_index')->default(1);
            $table->timestamps();

            $table->index(['academy_session_id', 'type', 'order_index'], 'academy_help_session_type_idx');
            $table->index(['academy_session_task_id', 'level', 'order_index'], 'academy_help_task_level_idx');
        });

        Schema::create('academy_student_help_unlocks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')
                ->constrained('users')
                ->cascadeOnDelete();
            $table->foreignId('academy_help_resource_id')
                ->constrained('academy_help_resources')
                ->cascadeOnDelete();
            $table->unsignedInteger('xp_spent');
            $table->timestamp('unlocked_at');

            $table->unique(['user_id', 'academy_help_resource_id'], 'academy_help_unlock_user_resource_uniq');
            $table->index(['user_id', 'unlocked_at'], 'academy_help_unlock_user_date_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('academy_student_help_unlocks');
        Schema::dropIfExists('academy_help_resources');
    }
};
