<?php

namespace App\Models;

use Carbon\Carbon;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Subtask extends Model
{
    use HasFactory;

    protected $fillable = [
        'task_id',
        'parent_id',
        'user_id',
        'title',
        'is_completed',
        'order_index',
        'completed_at',
        'deadline_date',
        'deadline_time',
    ];

    protected $casts = [
        'is_completed' => 'boolean',
        'order_index' => 'integer',
        'completed_at' => 'datetime',
        'deadline_date' => 'date:Y-m-d',
        'deadline_time' => 'string',
    ];

    public function task(): BelongsTo
    {
        return $this->belongsTo(Task::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function parent(): BelongsTo
    {
        return $this->belongsTo(Subtask::class, 'parent_id');
    }

    public function children(): HasMany
    {
        return $this->hasMany(Subtask::class, 'parent_id')->orderBy('order_index');
    }

    public function scopeRoot($query)
    {
        return $query->whereNull('parent_id')->orderBy('order_index');
    }
}