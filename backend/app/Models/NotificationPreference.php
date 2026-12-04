<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class NotificationPreference extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'push_enabled',
        'journal_reminder_enabled',
        'journal_reminder_time',
        'deadline_h1_enabled',
        'deadline_h2_enabled',
        'last_journal_reminder_date',
    ];

    protected $casts = [
        'push_enabled' => 'boolean',
        'journal_reminder_enabled' => 'boolean',
        'deadline_h1_enabled' => 'boolean',
        'deadline_h2_enabled' => 'boolean',
        'last_journal_reminder_date' => 'date:Y-m-d',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
