<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (!Schema::hasColumn('users', 'academy_xp_points')) {
                $table->unsignedInteger('academy_xp_points')->default(0)->after('is_approved');
            }
            if (!Schema::hasColumn('users', 'academy_restricted')) {
                $table->boolean('academy_restricted')->default(false)->after('academy_xp_points');
            }
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $cols = [];
            if (Schema::hasColumn('users', 'academy_restricted')) {
                $cols[] = 'academy_restricted';
            }
            if (Schema::hasColumn('users', 'academy_xp_points')) {
                $cols[] = 'academy_xp_points';
            }
            if (!empty($cols)) {
                $table->dropColumn($cols);
            }
        });
    }
};
