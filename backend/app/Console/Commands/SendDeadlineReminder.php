<?php

namespace App\Console\Commands;

use App\Models\Task;
use App\Services\WebPushService;
use Carbon\Carbon;
use Illuminate\Console\Command;

class SendDeadlineReminder extends Command
{
    protected $signature = 'notifications:deadline';

    protected $description = 'Kirim pengingat deadline tugas H-1 dan2 jam sebelum tenggat (Asia/Jakarta)';

    public function handle(WebPushService $pushService): int
    {
        $now = Carbon::now('Asia/Jakarta');
        $minDate = $now->copy()->subDays(2)->toDateString();
        $maxDate = $now->copy()->addDay()->toDateString();

        $tasks = Task::query()
            ->where('status', '!=', 'done')
            ->whereNotNull('deadline_date')
            ->whereBetween('deadline_date', [$minDate, $maxDate])
            ->with('user.notificationPreference')
            ->get();

        foreach ($tasks as $task) {
            $user = $task->user;
            $preference = $user->notificationPreference;

            $pushEnabled = $preference ? (bool) $preference->push_enabled : true;
            if (! $pushEnabled) {
                continue;
            }

            $deadlineAt = $this->deadlineAt($task);
            $windows = [
                [
                    'type' => 'h1',
                    'sendAt' => $deadlineAt->copy()->subDay(),
                    'enabled' => $preference ? (bool) $preference->deadline_h1_enabled : true,
                    'marker' => 'reminder_h1_sent_at',
                ],
                [
                    'type' => 'h2',
                    'sendAt' => $deadlineAt->copy()->subHours(2),
                    'enabled' => $preference ? (bool) $preference->deadline_h2_enabled : true,
                    'marker' => 'reminder_h2_sent_at',
                ],
            ];

            foreach ($windows as $window) {
                if (! $window['enabled'] || $task->{$window['marker']} !== null) {
                    continue;
                }

                if ($now->lt($window['sendAt']) || $now->gt($window['sendAt']->copy()->addMinutes(5))) {
                    continue;
                }

                try {
                    $sent = $pushService->send($user, [
                        'title' => "Pengingat Deadline: {$task->title}",
                        'body' => $this->body($task, $window['type'], $deadlineAt),
                        'url' => '/#jurnal-tugas',
                        'tag' => "deadline-{$window['type']}-{$task->id}",
                    ]);
                } catch (\Throwable $e) {
                    report($e);
                    $sent = 0;
                }

                if ($sent > 0) {
                    $task->update([$window['marker'] => $now]);
                }
            }
        }

        return self::SUCCESS;
    }

    private function deadlineAt(Task $task): Carbon
    {
        if ($task->deadline_time) {
            return Carbon::parse(
                $task->deadline_date->toDateString().' '.$task->deadline_time,
                'Asia/Jakarta'
            );
        }

        return Carbon::parse($task->deadline_date->toDateString(), 'Asia/Jakarta')
            ->addDay()
            ->subSecond();
    }

    private function body(Task $task, string $type, Carbon $deadlineAt): string
    {
        $when = $deadlineAt->format('d M Y, H:i').' WIB';

        if ($type === 'h1') {
            return "Tenggat \"{$task->title}\" jatuh tempo besok, {$when}.";
        }

        return "Tenggat \"{$task->title}\" tinggal2 jam lagi, {$when}.";
    }
}
