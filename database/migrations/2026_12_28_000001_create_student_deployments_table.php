<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('student_deployments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained('users')->cascadeOnDelete();
            $table->string('slug', 64)->unique();
            $table->string('title', 160);
            $table->text('description')->nullable();
            $table->string('project_type', 24)->default('static_web'); // static_web | python_flask
            $table->string('status', 24)->default('pending_review');   // pending_review | published | rejected | suspended
            $table->string('source_mode', 24)->default('upload');      // upload | ide_publish
            $table->string('staging_path', 255)->nullable();
            $table->string('live_path', 255)->nullable();
            $table->json('files_manifest')->nullable();
            $table->unsignedBigInteger('total_size_bytes')->default(0);
            $table->unsignedInteger('file_count')->default(0);
            $table->string('entry_file', 120)->default('index.html');
            $table->unsignedInteger('assigned_port')->nullable()->unique();
            $table->string('container_name', 100)->nullable();
            $table->string('runtime_status', 32)->default('stopped');  // stopped | running | static | error
            $table->text('runtime_error')->nullable();
            $table->unsignedInteger('version')->default(1);
            $table->timestamp('submitted_at')->nullable();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->text('review_feedback')->nullable();
            $table->timestamp('published_at')->nullable();
            $table->timestamps();

            $table->index(['status', 'project_type']);
            $table->index('published_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('student_deployments');
    }
};
