<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('informatique_languages', function (Blueprint $table) {
            $table->id();
            $table->string('name', 80);
            $table->string('slug', 60)->unique();
            $table->string('editor_mode', 40)->default('text');
            $table->string('file_extension', 20)->default('.txt');
            $table->text('starter_code')->nullable();
            $table->enum('execution_mode', [
                'browser_preview',
                'browser_js',
                'piston_api',
                'editor_only',
            ])->default('editor_only');
            $table->string('piston_runtime', 40)->nullable();
            $table->boolean('is_active')->default(true)->index();
            $table->unsignedInteger('order_index')->default(1)->index();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('informatique_languages');
    }
};
