<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        // 1. Allow negative XP balance on users (fraud sanction deducts 2x XP even from 0 -> negative balance)
        if (Schema::hasTable('users') && Schema::hasColumn('users', 'academy_xp_points')) {
            Schema::table('users', function (Blueprint $table) {
                $table->integer('academy_xp_points')->default(0)->change();
            });
        }

        // 2. Add 5-min revision cooldown & fraud tracking columns on academy_task_submissions
        if (Schema::hasTable('academy_task_submissions')) {
            Schema::table('academy_task_submissions', function (Blueprint $table) {
                if (!Schema::hasColumn('academy_task_submissions', 'is_fraud')) {
                    $table->boolean('is_fraud')->default(false)->after('teacher_feedback');
                }
                if (!Schema::hasColumn('academy_task_submissions', 'fraud_penalty_xp')) {
                    $table->unsignedInteger('fraud_penalty_xp')->default(0)->after('is_fraud');
                }
                if (!Schema::hasColumn('academy_task_submissions', 'resubmit_available_at')) {
                    $table->timestamp('resubmit_available_at')->nullable()->after('reviewed_at');
                }
            });
        }

        // 3. Create fraud penalties audit log table
        if (!Schema::hasTable('academy_xp_penalties')) {
            Schema::create('academy_xp_penalties', function (Blueprint $table) {
                $table->id();
                $table->foreignId('student_id')
                    ->constrained('users')
                    ->cascadeOnDelete();
                $table->foreignId('teacher_id')
                    ->nullable()
                    ->constrained('users')
                    ->nullOnDelete();
                $table->foreignId('academy_session_task_id')
                    ->nullable()
                    ->constrained('academy_session_tasks')
                    ->nullOnDelete();
                $table->foreignId('academy_task_submission_id')
                    ->nullable()
                    ->constrained('academy_task_submissions')
                    ->nullOnDelete();
                $table->unsignedInteger('base_xp');
                $table->unsignedInteger('penalty_xp'); // always 2 * base_xp for fraud
                $table->string('reason', 500);
                $table->timestamps();

                $table->index(['student_id', 'created_at'], 'academy_xp_penalties_student_idx');
            });
        }

        // 4. Extend academy_help_resources.type to support 'session_doc' (paid targeted documentation)
        // Use VARCHAR(32) on MySQL & SQLite for smooth cross-DB support
        if (Schema::hasTable('academy_help_resources')) {
            $driver = DB::getDriverName();
            if (in_array($driver, ['mysql', 'mariadb'], true)) {
                DB::statement("ALTER TABLE academy_help_resources MODIFY COLUMN type VARCHAR(32) NOT NULL DEFAULT 'debug_guide'");
            } elseif ($driver === 'sqlite') {
                // SQLite stores ENUM as CHECK constraint; rebuild table cleanly if needed
                DB::statement('PRAGMA foreign_keys = OFF');
                Schema::create('academy_help_resources_tmp', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('academy_session_id')->nullable();
                    $table->unsignedBigInteger('academy_session_task_id')->nullable();
                    $table->string('type', 32)->default('debug_guide');
                    $table->unsignedTinyInteger('level')->default(1);
                    $table->string('title', 200);
                    $table->text('content');
                    $table->unsignedInteger('xp_cost')->default(10);
                    $table->unsignedInteger('order_index')->default(1);
                    $table->timestamps();
                });

                DB::statement('INSERT INTO academy_help_resources_tmp (id, academy_session_id, academy_session_task_id, type, level, title, content, xp_cost, order_index, created_at, updated_at) SELECT id, academy_session_id, academy_session_task_id, type, level, title, content, xp_cost, order_index, created_at, updated_at FROM academy_help_resources');
                Schema::drop('academy_help_resources');
                Schema::rename('academy_help_resources_tmp', 'academy_help_resources');

                Schema::table('academy_help_resources', function (Blueprint $table) {
                    $table->index(['academy_session_id', 'type', 'order_index'], 'academy_help_session_type_idx');
                    $table->index(['academy_session_task_id', 'level', 'order_index'], 'academy_help_task_level_idx');
                });
                DB::statement('PRAGMA foreign_keys = ON');
            } else {
                Schema::table('academy_help_resources', function (Blueprint $table) {
                    $table->string('type', 32)->default('debug_guide')->change();
                });
            }
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('academy_xp_penalties');

        if (Schema::hasTable('academy_task_submissions')) {
            Schema::table('academy_task_submissions', function (Blueprint $table) {
                $cols = [];
                foreach (['is_fraud', 'fraud_penalty_xp', 'resubmit_available_at'] as $c) {
                    if (Schema::hasColumn('academy_task_submissions', $c)) {
                        $cols[] = $c;
                    }
                }
                if (!empty($cols)) {
                    $table->dropColumn($cols);
                }
            });
        }
    }
};
