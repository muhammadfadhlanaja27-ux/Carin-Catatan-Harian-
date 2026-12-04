<?php

namespace App\Services;

use App\Models\Task;
use Carbon\Carbon;

class RecurringTaskService
{
    public function generateInstances(Task $parent, Carbon $startDate, Carbon $endDate): array
    {
        if (!$parent->is_recurring || !$parent->deadline_date) {
            return [];
        }

        $dates = $this->generateDates($parent, $startDate, $endDate);
        $created = [];

        foreach ($dates as $date) {
            if ($this->instanceExists($parent, $date)) {
                continue;
            }

            $instance = $this->createInstance($parent, $date);
            $created[] = $instance;
        }

        return $created;
    }

    public function generateAllUpcomingInstances(?Carbon $untilDate = null): array
    {
        $until = $untilDate ?? Carbon::now('Asia/Jakarta')->addDays(30);
        $parents = Task::where('is_recurring', true)
            ->where('is_recurring_instance', false)
            ->whereNotNull('deadline_date')
            ->get();

        $total = 0;
        $errors = [];

        foreach ($parents as $parent) {
            try {
                $start = Carbon::now('Asia/Jakarta')->startOfDay();
                $end = $until->copy()->endOfDay();

                if ($parent->recurrence_end_date && $parent->recurrence_end_date < $end->toDateString()) {
                    $end = Carbon::parse($parent->recurrence_end_date, 'Asia/Jakarta')->endOfDay();
                }

                if ($start > $end) {
                    continue;
                }

                $created = $this->generateInstances($parent, $start, $end);
                $total += count($created);
            } catch (\Exception $e) {
                $errors[] = [
                    'task_id' => $parent->id,
                    'task_title' => $parent->title,
                    'error' => $e->getMessage(),
                ];
            }
        }

        return ['generated' => $total, 'errors' => $errors];
    }

    public function instanceExists(Task $parent, Carbon $date): bool
    {
        return Task::where('recurrence_parent_id', $parent->id)
            ->whereDate('deadline_date', $date->toDateString())
            ->exists();
    }

    public function buildRrule(Task $task): ?string
    {
        if (!$task->is_recurring) {
            return null;
        }

        $freq = strtoupper($task->recurrence_type);

        $parts = ["FREQ={$freq}"];

        if ($task->recurrence_type === 'weekly' && !empty($task->recurrence_days)) {
            $dayMap = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
            $days = array_map(fn($d) => $dayMap[$d] ?? '', $task->recurrence_days);
            $parts[] = 'BYDAY=' . implode(',', $days);
        }

        if ($task->recurrence_end_date) {
            $until = Carbon::parse($task->recurrence_end_date, 'Asia/Jakarta')->endOfDay();
            $parts[] = 'UNTIL=' . $until->format('Ymd\THis\Z');
        }

        return implode(';', $parts);
    }

    protected function generateDates(Task $parent, Carbon $start, Carbon $end): array
    {
        $dates = [];
        $baseDate = Carbon::parse($parent->deadline_date, 'Asia/Jakarta')->startOfDay();

        if ($start < $baseDate) {
            $start = $baseDate->copy();
        }

        $endDate = $end->copy()->endOfDay();
        if ($parent->recurrence_end_date) {
            $recurrenceEnd = Carbon::parse($parent->recurrence_end_date, 'Asia/Jakarta')->endOfDay();
            if ($endDate > $recurrenceEnd) {
                $endDate = $recurrenceEnd;
            }
        }

        $current = $start->copy();

        while ($current <= $endDate) {
            if ($this->dateMatchesPattern($parent, $current)) {
                $dates[] = $current->copy();
            }
            $current->addDay();
        }

        return $dates;
    }

    protected function dateMatchesPattern(Task $parent, Carbon $date): bool
    {
        $baseDate = Carbon::parse($parent->deadline_date, 'Asia/Jakarta')->startOfDay();

        return match ($parent->recurrence_type) {
            'daily' => true,
            'weekly' => in_array((int) $date->dayOfWeek, $parent->recurrence_days ?? []),
            'monthly' => $date->day === $baseDate->day || $this->isEndOfMonthMatch($date, $baseDate),
            'yearly' => $date->day === $baseDate->day && $date->month === $baseDate->month,
            default => false,
        };
    }

    protected function isEndOfMonthMatch(Carbon $date, Carbon $baseDate): bool
    {
        if ($baseDate->day !== $baseDate->daysInMonth) {
            return false;
        }

        return $date->day === $date->daysInMonth;
    }

    protected function createInstance(Task $parent, Carbon $date): Task
    {
        return Task::create([
            'user_id' => $parent->user_id,
            'title' => $parent->title,
            'description' => $parent->description,
            'deadline_date' => $date->toDateString(),
            'deadline_time' => $parent->deadline_time,
            'priority' => $parent->priority,
            'status' => 'todo',
            'is_recurring_instance' => true,
            'recurrence_parent_id' => $parent->id,
        ]);
    }
}
