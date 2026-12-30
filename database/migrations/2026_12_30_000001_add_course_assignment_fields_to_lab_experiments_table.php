<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('lab_experiments', function (Blueprint $table) {
            if (!Schema::hasColumn('lab_experiments', 'requires_assignment')) {
                $table->boolean('requires_assignment')
                    ->default(false)
                    ->after('is_active')
                    ->index();
            }

            if (!Schema::hasColumn('lab_experiments', 'target_level')) {
                $table->string('target_level', 120)
                    ->nullable()
                    ->after('requires_assignment');
            }

            if (!Schema::hasColumn('lab_experiments', 'course_chapter')) {
                $table->string('course_chapter', 200)
                    ->nullable()
                    ->after('target_level');
            }
        });
    }

    public function down(): void
    {
        Schema::table('lab_experiments', function (Blueprint $table) {
            $drop = array_values(array_filter([
                Schema::hasColumn('lab_experiments', 'course_chapter') ? 'course_chapter' : null,
                Schema::hasColumn('lab_experiments', 'target_level') ? 'target_level' : null,
                Schema::hasColumn('lab_experiments', 'requires_assignment') ? 'requires_assignment' : null,
            ]));

            if (!empty($drop)) {
                $table->dropColumn($drop);
            }
        });
    }
};
