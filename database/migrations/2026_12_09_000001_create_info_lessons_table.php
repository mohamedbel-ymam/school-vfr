<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('info_lessons', function (Blueprint $table) {
            $table->id();
            $table->foreignId('teacher_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('class_id')->nullable()->constrained('degrees')->nullOnDelete();
            $table->string('language', 20); // python | html | css | html_css
            $table->string('title', 200);
            $table->string('slug', 200)->unique();
            $table->longText('documentation_md');
            $table->json('tutorial_steps');
            $table->unsignedInteger('order_index')->default(0);
            $table->boolean('is_published')->default(true);
            $table->timestamps();

            $table->index(['is_published', 'language'], 'idx_info_lessons_pub_lang');
            $table->index(['class_id', 'is_published'], 'idx_info_lessons_class_pub');
            $table->index('teacher_id', 'idx_info_lessons_teacher');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('info_lessons');
    }
};
