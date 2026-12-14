<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('info_access_codes', function (Blueprint $table) {
            $table->id();
            $table->string('code', 16)->unique('uq_info_access_codes_code');
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('starts_at');
            $table->timestamp('expires_at');
            $table->timestamp('grace_until');
            $table->timestamp('revoked_at')->nullable();
            $table->boolean('single_use')->default(false);
            $table->unsignedInteger('used_count')->default(0);
            $table->timestamp('last_used_at')->nullable();
            $table->timestamps();

            $table->index(['expires_at', 'revoked_at'], 'idx_info_codes_exp_revoked');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('info_access_codes');
    }
};
