<?php

namespace App\Models;

use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Task extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'title',
        'description',
        'deadline_date',
        'deadline_time',
        'priority',
        'status',
        'google_event_id',
        'completed_at',
        'is_recurring',
        'recurrence_type',
        'recurrence_days',
        'recurrence_end_date',
        'recurrence_parent_id',
        'is_recurring_instance',
        'reminder_h1_sent_at',
        'reminder_h2_sent_at',
    ];

    protected $attributes = [
        'priority' => 'medium',
        'status' => 'todo',
        'is_recurring' => false,
        'is_recurring_instance' => false,
    ];

    protected $casts = [
        'deadline_date' => 'date:Y-m-d',
        'deadline_time' => 'string',
        'completed_at' => 'datetime',
        'is_recurring' => 'boolean',
        'recurrence_days' => 'array',
        'recurrence_end_date' => 'date:Y-m-d',
        'is_recurring_instance' => 'boolean',
        'reminder_h1_sent_at' => 'datetime',
        'reminder_h2_sent_at' => 'datetime',
    ];

    protected $appends = [
        'urgency',
        'diff_days',
        'urgency_label',
        'deadline_datetime',
        'recurrence_label',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function journals(): HasMany
    {
        return $this->hasMany(Journal::class);
    }

    public function subtasks(): HasMany
    {
        return $this->hasMany(Subtask::class)->orderBy('order_index');
    }

    public function recurrenceParent(): BelongsTo
    {
        return $this->belongsTo(Task::class, 'recurrence_parent_id');
    }

    public function recurrenceInstances(): HasMany
    {
        return $this->hasMany(Task::class, 'recurrence_parent_id')->orderBy('deadline_date', 'asc');
    }

    public function activities(): HasMany
    {
        return $this->hasMany(TaskActivity::class)->orderBy('created_at', 'desc')->orderBy('id', 'desc');
    }

    public function getRecurrenceLabelAttribute(): ?string
    {
        if (! $this->is_recurring) {
            return null;
        }

        $labels = [
            'daily' => 'Harian',
            'weekly' => 'Mingguan',
            'monthly' => 'Bulanan',
            'yearly' => 'Tahunan',
        ];

        $label = $labels[$this->recurrence_type] ?? 'Berulang';

        if ($this->recurrence_type === 'weekly' && ! empty($this->recurrence_days)) {
            $dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
            $days = array_map(fn ($d) => $dayNames[$d] ?? '', $this->recurrence_days);
            $label .= ' ('.implode(', ', $days).')';
        }

        if ($this->recurrence_end_date) {
            $label .= ' · s/d '.Carbon::parse($this->recurrence_end_date, 'Asia/Jakarta')->format('d M Y');
        }

        return $label;
    }

    public function getDiffDaysAttribute(): ?int
    {
        if (! $this->deadline_date) {
            return null;
        }

        $today = Carbon::now('Asia/Jakarta')->startOfDay();
        $deadline = Carbon::parse($this->deadline_date, 'Asia/Jakarta')->startOfDay();

        return (int) $today->diffInDays($deadline, false);
    }

    public function getUrgencyAttribute(): string
    {
        if ($this->status === 'done') {
            return 'scheduled';
        }

        $diff = $this->diff_days;

        if ($this->deadline_date !== null && $diff <= 2) {
            return 'urgent';
        }

        if ($this->deadline_date !== null && $diff >= 3 && $diff <= 7) {
            return 'soon';
        }

        return 'scheduled';
    }

    public function getUrgencyLabelAttribute(): string
    {
        if ($this->status === 'done') {
            return 'Selesai';
        }

        $diff = $this->diff_days;

        if ($this->deadline_date === null) {
            return 'Terjadwal · Tanpa tenggat';
        }

        $timePart = $this->deadline_time ? ' '.$this->deadline_time.' WIB' : '';

        if ($diff < 0) {
            return 'Mendesak · Terlewat '.abs($diff).' hari'.$timePart;
        }

        if ($diff === 0) {
            return 'Mendesak · Hari ini'.$timePart;
        }

        if ($diff === 1) {
            return 'Mendesak · Besok'.$timePart;
        }

        if ($diff === 2) {
            return 'Mendesak · 2 hari lagi'.$timePart;
        }

        if ($diff <= 7) {
            return 'Segera · '.$diff.' hari lagi'.$timePart;
        }

        return 'Terjadwal · '.$diff.' hari lagi'.$timePart;
    }

    public function getDeadlineDatetimeAttribute(): ?string
    {
        if (! $this->deadline_date || ! $this->deadline_time) {
            return null;
        }

        $dateStr = $this->deadline_date instanceof Carbon
            ? $this->deadline_date->format('Y-m-d')
            : $this->deadline_date;

        return Carbon::parse($dateStr.' '.$this->deadline_time, 'Asia/Jakarta')
            ->format('Y-m-d H:i:s');
    }

    public function scopeOrderByUrgency(Builder $query, ?string $todayWib = null): Builder
    {
        $today = $todayWib ?: Carbon::now('Asia/Jakarta')->toDateString();

        $diffSql = config('database.default') === 'sqlite'
            ? 'CAST(julianday(deadline_date) - julianday(?) AS INTEGER)'
            : 'DATEDIFF(deadline_date, ?)';

        return $query
            ->orderByRaw("CASE WHEN status = 'done' THEN 1 ELSE 0 END ASC")
            ->orderByRaw("
                CASE
                    WHEN status != 'done' AND deadline_date IS NOT NULL AND {$diffSql} <= 2 THEN 1
                    WHEN status != 'done' AND deadline_date IS NOT NULL AND {$diffSql} <= 7 THEN 2
                    ELSE 3
                END ASC
            ", [$today, $today])
            ->orderByRaw('CASE WHEN deadline_date IS NULL THEN 1 ELSE 0 END ASC')
            ->orderBy('deadline_date', 'asc')
            ->orderByRaw('CASE WHEN deadline_time IS NULL THEN 1 ELSE 0 END ASC')
            ->orderBy('deadline_time', 'asc')
            ->orderByRaw("
                CASE priority
                    WHEN 'high' THEN 1
                    WHEN 'medium' THEN 2
                    WHEN 'low' THEN 3
                    ELSE 4
                END ASC
            ")
            ->orderBy('completed_at', 'desc');
    }
}
