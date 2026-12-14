<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('info_sms_schedules', function (Blueprint $table) {
            $table->id();
            $table->foreignId('group_id')->constrained('groups')->cascadeOnDelete();
            $table->date('session_date');
            $table->string('session_time', 16); // e.g. "14:30" or "14h30"
            $table->timestamp('send_at');
            $table->text('message_template');
            $table->boolean('auto_enabled')->default(true);
            $table->string('status', 20)->default('pending'); // pending | processing | sent | failed | cancelled
            $table->timestamp('sent_at')->nullable();
            $table->text('last_error')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['auto_enabled', 'status', 'send_at'], 'idx_info_sms_sched_due');
            $table->index(['group_id', 'session_date'], 'idx_info_sms_sched_group_date');
        });

        Schema::create('sms_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('group_id')->nullable()->constrained('groups')->nullOnDelete();
            $table->foreignId('schedule_id')->nullable()->constrained('info_sms_schedules')->nullOnDelete();
            $table->foreignId('recipient_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('recipient_name', 200);
            $table->string('phone', 50)->nullable();
            $table->string('session_time', 20)->nullable();
            $table->text('message');
            $table->string('driver', 40)->default('log');
            $table->string('status', 20)->default('logged'); // sent | logged | failed | skipped
            $table->string('provider_message_id', 120)->nullable();
            $table->text('error_message')->nullable();
            $table->string('mode', 20)->default('manual'); // manual | automatic
            $table->foreignId('triggered_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('sent_at')->nullable();
            $table->timestamps();

            $table->index(['group_id', 'created_at'], 'idx_sms_logs_group_created');
            $table->index(['status', 'created_at'], 'idx_sms_logs_status_created');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('sms_logs');
        Schema::dropIfExists('info_sms_schedules');
    }
};
