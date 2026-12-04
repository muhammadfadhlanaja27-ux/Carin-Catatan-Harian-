<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tasks', function (Blueprint $table) {
            $table->timestamp('reminder_h1_sent_at')->nullable()->after('completed_at');
            $table->timestamp('reminder_h2_sent_at')->nullable()->after('reminder_h1_sent_at');
        });
    }

    public function down(): void
    {
        Schema::table('tasks', function (Blueprint $table) {
            $table->dropColumn(['reminder_h1_sent_at', 'reminder_h2_sent_at']);
        });
    }
};
