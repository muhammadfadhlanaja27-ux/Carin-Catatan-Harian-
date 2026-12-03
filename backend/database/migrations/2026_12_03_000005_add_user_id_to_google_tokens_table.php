<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('google_tokens', function (Blueprint $table) {
            $table->text('refresh_token')->nullable()->change();
            $table->foreignId('user_id')->nullable()->after('id')->unique()->constrained('users')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('google_tokens', function (Blueprint $table) {
            $table->dropUnique(['user_id']);
            $table->dropConstrainedForeignId('user_id');
            $table->text('refresh_token')->nullable(false)->change();
        });
    }
};
