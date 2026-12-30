<?php

namespace App\Console\Commands;

use App\Models\CustomHoliday;
use App\Models\NotificationPreference;
use App\Services\WebPushService;
use Carbon\Carbon;
use Illuminate\Console\Command;

class SendJournalReminder extends Command
{
    protected $signature = 'notifications:journal';

    protected $description = 'Kirim pengingat pengisian jurnal hari kerja (Asia/Jakarta)';

    public function handle(WebPushService $pushService): int
    {
        $now = Carbon::now('Asia/Jakarta');

        if ($now->isWeekend()) {
            return self::SUCCESS;
        }

        $today = $now->toDateString();

        // User dengan tanggal merah custom (libur kantor dkk) hari ini tidak diingatkan.
        $holidayUserIds = CustomHoliday::where('date', $today)->pluck('user_id')->all();

        $preferences = NotificationPreference::query()
            ->where('push_enabled', true)
            ->where('journal_reminder_enabled', true)
            ->whereHas('user', function ($query) {
                $query->has('pushSubscriptions');
            })
            ->with('user.pushSubscriptions')
            ->get();

        foreach ($preferences as $preference) {
            if (in_array($preference->user_id, $holidayUserIds, true)) {
                continue;
            }

            $sendAt = Carbon::parse("{$today} {$preference->journal_reminder_time}", 'Asia/Jakarta');

            if ($now->lt($sendAt) || $now->gt($sendAt->copy()->addMinutes(5))) {
                continue;
            }

            if ($preference->last_journal_reminder_date?->toDateString() === $today) {
                continue;
            }

            $journalExists = $preference->user->journals()
                ->where('activity_date', $today)
                ->exists();

            if ($journalExists) {
                $preference->update(['last_journal_reminder_date' => $today]);

                continue;
            }

            try {
                $sent = $pushService->send($preference->user, [
                    'title' => 'Pengingat Jurnal Harian',
                    'body' => 'Jangan lupa mencatat jurnal kegiatan hari ini sebelum pulang.',
                    'url' => '/#jurnal-tugas',
                    'tag' => "journal-reminder-{$today}",
                ]);
            } catch (\Throwable $e) {
                report($e);
                $sent = 0;
            }

            if ($sent > 0) {
                $preference->update(['last_journal_reminder_date' => $today]);
            }
        }

        return self::SUCCESS;
    }
}
