<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('lab_experiments') && Schema::hasColumn('lab_experiments', 'subject')) {
            Schema::table('lab_experiments', function (Blueprint $table) {
                $table->string('subject', 40)->change();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('lab_experiments') && Schema::hasColumn('lab_experiments', 'subject')) {
            Schema::table('lab_experiments', function (Blueprint $table) {
                $table->string('subject', 20)->change();
            });
        }
    }
};
