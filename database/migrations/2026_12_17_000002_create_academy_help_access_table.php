<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('academy_help_access', function (Blueprint $table) {
            $table->id();
            $table->enum('scope_type', ['degree', 'group', 'student']);
            $table->foreignId('degree_id')->nullable()->constrained('degrees')->cascadeOnDelete();
            $table->foreignId('group_id')->nullable()->constrained('groups')->cascadeOnDelete();
            $table->foreignId('student_id')->nullable()->constrained('users')->cascadeOnDelete();

            // Set academy_session_id (with task_id null) for the Session Debug Center;
            // Set academy_session_task_id for a specific Task's progressive hints.
            $table->foreignId('academy_session_id')->nullable()->constrained('academy_sessions')->cascadeOnDelete();
            $table->foreignId('academy_session_task_id')->nullable()->constrained('academy_session_tasks')->cascadeOnDelete();

            $table->boolean('is_open')->default(false);
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['academy_session_id', 'scope_type', 'is_open'], 'academy_help_acc_sess_scope_idx');
            $table->index(['academy_session_task_id', 'scope_type', 'is_open'], 'academy_help_acc_task_scope_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('academy_help_access');
    }
};
