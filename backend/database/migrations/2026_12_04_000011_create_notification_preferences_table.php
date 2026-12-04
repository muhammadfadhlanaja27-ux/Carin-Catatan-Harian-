<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('notification_preferences', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained('users')->onDelete('cascade');
            $table->boolean('push_enabled')->default(true);
            $table->boolean('journal_reminder_enabled')->default(true);
            $table->time('journal_reminder_time')->default('17:00');
            $table->boolean('deadline_h1_enabled')->default(true);
            $table->boolean('deadline_h2_enabled')->default(true);
            $table->date('last_journal_reminder_date')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('notification_preferences');
    }
};
