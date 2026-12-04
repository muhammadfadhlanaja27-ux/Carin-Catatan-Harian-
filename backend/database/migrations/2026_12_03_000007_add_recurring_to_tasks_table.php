<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tasks', function (Blueprint $table) {
            $table->boolean('is_recurring')->default(false)->after('google_event_id');
            $table->enum('recurrence_type', ['daily', 'weekly', 'monthly', 'yearly'])->nullable()->after('is_recurring');
            $table->json('recurrence_days')->nullable()->after('recurrence_type');
            $table->date('recurrence_end_date')->nullable()->after('recurrence_days');
            $table->unsignedBigInteger('recurrence_parent_id')->nullable()->after('recurrence_end_date');
            $table->boolean('is_recurring_instance')->default(false)->after('recurrence_parent_id');

            $table->foreign('recurrence_parent_id')->references('id')->on('tasks')->onDelete('cascade');
            $table->index(['is_recurring', 'is_recurring_instance']);
            $table->index('recurrence_parent_id');
        });
    }

    public function down(): void
    {
        Schema::table('tasks', function (Blueprint $table) {
            $table->dropForeign(['recurrence_parent_id']);
            $table->dropIndex(['is_recurring', 'is_recurring_instance']);
            $table->dropIndex(['recurrence_parent_id']);
            $table->dropColumn([
                'is_recurring',
                'recurrence_type',
                'recurrence_days',
                'recurrence_end_date',
                'recurrence_parent_id',
                'is_recurring_instance',
            ]);
        });
    }
};
