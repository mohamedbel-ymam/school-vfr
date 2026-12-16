<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        // 1. Parcours (Tracks: e.g. "Python vers Web", "HTML/CSS")
        Schema::create('academy_tracks', function (Blueprint $table) {
            $table->id();
            $table->string('title', 160);
            $table->string('slug', 160)->unique();
            $table->text('description')->nullable();
            $table->string('language', 32)->default('python'); // python | html_css | javascript | general
            $table->string('icon', 64)->nullable();
            $table->string('color', 32)->default('indigo');
            $table->unsignedSmallInteger('order_index')->default(0);
            $table->boolean('is_active')->default(true);
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['is_active', 'order_index']);
        });

        // 2. Séances ordonnées d'un parcours (prefixed academy_sessions to avoid colliding with Laravel HTTP sessions table)
        Schema::create('academy_sessions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('track_id')->constrained('academy_tracks')->cascadeOnDelete();
            $table->string('title', 200);
            $table->string('slug', 180);
            $table->unsignedSmallInteger('order_index')->default(1);
            $table->unsignedSmallInteger('duration_minutes')->default(90);
            $table->json('logic_riddle')->nullable();    // { title, prompt, hints[], accepted_answers[], case_sensitive, xp_reward, duration_seconds }
            $table->json('teacher_guide')->nullable();   // { duration_minutes, markdown, steps[], live_code_example } — NEVER exposed to students
            $table->longText('student_memo')->nullable(); // Markdown synthetic cheat sheet
            $table->boolean('is_published')->default(true);
            $table->timestamps();

            $table->unique(['track_id', 'slug'], 'academy_sessions_track_slug_unique');
            $table->index(['track_id', 'order_index'], 'academy_sessions_track_order_idx');
        });

        // 3. Tâches pratiques illimitées par séance (essentiel, avance, boss)
        Schema::create('academy_session_tasks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('academy_session_id')->constrained('academy_sessions')->cascadeOnDelete();
            $table->string('title', 200);
            $table->longText('description');
            $table->string('tier', 20)->default('essentiel'); // essentiel | avance | boss
            $table->unsignedSmallInteger('xp_reward')->default(20);
            $table->unsignedSmallInteger('order_index')->default(1);
            $table->text('starter_hint')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->index(['academy_session_id', 'tier', 'order_index'], 'academy_tasks_session_tier_order_idx');
        });

        // 4. Contrôle d'accès fin (classe/degree, groupe, ou override individuel élève)
        Schema::create('academy_session_access', function (Blueprint $table) {
            $table->id();
            $table->foreignId('academy_session_id')->constrained('academy_sessions')->cascadeOnDelete();
            $table->string('scope_type', 20); // degree | group | student
            $table->foreignId('degree_id')->nullable()->constrained('degrees')->cascadeOnDelete();
            $table->foreignId('group_id')->nullable()->constrained('groups')->cascadeOnDelete();
            $table->foreignId('student_id')->nullable()->constrained('users')->cascadeOnDelete();
            $table->string('status', 20)->default('locked'); // unlocked | locked
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['academy_session_id', 'degree_id'], 'academy_access_session_degree_uniq');
            $table->unique(['academy_session_id', 'group_id'], 'academy_access_session_group_uniq');
            $table->unique(['academy_session_id', 'student_id'], 'academy_access_session_student_uniq');
            $table->index(['scope_type', 'status'], 'academy_access_scope_status_idx');
        });

        // 5. Soumissions des tâches pratiques & attribution XP
        Schema::create('academy_task_submissions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('academy_task_id')->constrained('academy_session_tasks')->cascadeOnDelete();
            $table->foreignId('student_id')->constrained('users')->cascadeOnDelete();
            $table->string('status', 24)->default('todo'); // todo | pending_review | validated | needs_revision
            $table->longText('submission_text')->nullable();
            $table->text('teacher_feedback')->nullable();
            $table->unsignedSmallInteger('xp_awarded')->default(0);
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('submitted_at')->nullable();
            $table->timestamp('reviewed_at')->nullable();
            $table->timestamps();

            $table->unique(['academy_task_id', 'student_id'], 'academy_task_sub_unique');
            $table->index(['status', 'submitted_at'], 'academy_task_sub_status_idx');
            $table->index(['student_id', 'status'], 'academy_task_sub_student_idx');
        });

        // 6. Tentatives d'énigme logique (suivi + podium 5 min + XP)
        Schema::create('academy_riddle_attempts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('academy_session_id')->constrained('academy_sessions')->cascadeOnDelete();
            $table->foreignId('student_id')->constrained('users')->cascadeOnDelete();
            $table->string('answer_text', 500);
            $table->boolean('is_correct')->default(false);
            $table->unsignedSmallInteger('xp_awarded')->default(0);
            $table->timestamp('solved_at')->nullable();
            $table->timestamps();

            $table->index(['academy_session_id', 'is_correct', 'solved_at'], 'academy_riddle_podium_idx');
            $table->index(['academy_session_id', 'student_id'], 'academy_riddle_student_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('academy_riddle_attempts');
        Schema::dropIfExists('academy_task_submissions');
        Schema::dropIfExists('academy_session_access');
        Schema::dropIfExists('academy_session_tasks');
        Schema::dropIfExists('academy_sessions');
        Schema::dropIfExists('academy_tracks');
    }
};
