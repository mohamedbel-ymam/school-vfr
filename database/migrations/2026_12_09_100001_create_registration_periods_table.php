<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('registration_periods', function (Blueprint $table) {
            $table->id();
            $table->string('academic_year', 20); // e.g. "2026-2027"
            $table->string('title', 200);
            $table->dateTime('starts_at');
            $table->dateTime('ends_at');
            $table->boolean('is_active')->default(false);
            $table->json('allowed_levels')->nullable(); // JSON array of degree IDs open for registration
            $table->boolean('require_pre_authorization')->default(false);
            $table->unsignedInteger('max_capacity_per_class')->nullable();
            $table->text('instructions_fr')->nullable();
            $table->timestamps();

            $table->index(['is_active', 'starts_at', 'ends_at'], 'idx_reg_periods_window');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('registration_periods');
    }
};
