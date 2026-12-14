<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('allowed_students', function (Blueprint $table) {
            $table->id();
            $table->string('first_name', 120);
            $table->string('last_name', 120);
            $table->string('full_name', 255);
            $table->string('normalized_name', 255)->unique('uq_allowed_students_normalized_name');
            $table->foreignId('degree_id')->nullable()->constrained('degrees')->nullOnDelete();
            $table->string('status', 20)->default('available'); // available | pending | approved
            $table->foreignId('claimed_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('consumed_at')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['status', 'degree_id'], 'idx_allowed_students_status_degree');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('allowed_students');
    }
};
