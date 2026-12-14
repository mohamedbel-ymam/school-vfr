<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('sms_logs', function (Blueprint $table) {
            if (!Schema::hasColumn('sms_logs', 'channel')) {
                $table->string('channel', 20)->default('sms')->after('schedule_id'); // in_app | web_push | email | sms
            }
            if (!Schema::hasColumn('sms_logs', 'recipient_type')) {
                $table->string('recipient_type', 20)->default('student')->after('recipient_user_id'); // student | parent
            }
            if (!Schema::hasColumn('sms_logs', 'recipient_email')) {
                $table->string('recipient_email', 190)->nullable()->after('phone');
            }
            if (!Schema::hasColumn('sms_logs', 'session_date')) {
                $table->string('session_date', 32)->nullable()->after('session_time');
            }
            if (!Schema::hasColumn('sms_logs', 'metadata')) {
                $table->json('metadata')->nullable()->after('error_message');
            }

            $table->index(['channel', 'status', 'created_at'], 'idx_notif_logs_channel_status_created');
            $table->index(['group_id', 'channel', 'created_at'], 'idx_notif_logs_group_channel');
        });

        Schema::table('info_sms_schedules', function (Blueprint $table) {
            if (!Schema::hasColumn('info_sms_schedules', 'channels')) {
                $table->json('channels')->nullable()->after('message_template');
            }
            if (!Schema::hasColumn('info_sms_schedules', 'include_parents')) {
                $table->boolean('include_parents')->default(true)->after('channels');
            }
            if (!Schema::hasColumn('info_sms_schedules', 'sms_fallback_only')) {
                $table->boolean('sms_fallback_only')->default(false)->after('include_parents');
            }
        });
    }

    public function down(): void
    {
        Schema::table('info_sms_schedules', function (Blueprint $table) {
            foreach (['sms_fallback_only', 'include_parents', 'channels'] as $col) {
                if (Schema::hasColumn('info_sms_schedules', $col)) {
                    $table->dropColumn($col);
                }
            }
        });

        Schema::table('sms_logs', function (Blueprint $table) {
            foreach (['idx_notif_logs_channel_status_created', 'idx_notif_logs_group_channel'] as $idx) {
                try {
                    $table->dropIndex($idx);
                } catch (\Throwable $e) {
                }
            }
            foreach (['metadata', 'session_date', 'recipient_email', 'recipient_type', 'channel'] as $col) {
                if (Schema::hasColumn('sms_logs', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
