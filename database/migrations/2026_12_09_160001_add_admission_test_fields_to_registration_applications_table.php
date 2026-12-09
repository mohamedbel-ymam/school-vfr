<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('registration_applications', function (Blueprint $table) {
            $table->dateTime('test_date')->nullable()->after('status');
            $table->string('test_location', 150)->nullable()->after('test_date');
            $table->decimal('test_score', 5, 2)->nullable()->after('test_location');
            $table->boolean('test_passed')->nullable()->after('test_score');
        });
    }

    public function down(): void
    {
        Schema::table('registration_applications', function (Blueprint $table) {
            $table->dropColumn(['test_date', 'test_location', 'test_score', 'test_passed']);
        });
    }
};
