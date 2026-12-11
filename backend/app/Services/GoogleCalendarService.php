<?php

namespace App\Services;

use App\Models\Task;
use App\Models\User;
use App\Support\HtmlSanitizer;
use Carbon\Carbon;
use Google\Client;
use Google\Service\Calendar;
use Google\Service\Calendar\Event;
use Google\Service\Calendar\EventDateTime;
use Google\Service\Calendar\EventReminder;
use Google\Service\Calendar\EventReminders;
use Illuminate\Support\Facades\Log;

class GoogleCalendarService
{
    public function __construct(private TaskActivityService $activityService) {}

    protected function makeClient(): Client
    {
        $client = new Client;
        $client->setClientId(config('services.google.client_id'));
        $client->setClientSecret(config('services.google.client_secret'));
        $client->setRedirectUri(config('services.google.redirect_uri'));
        $client->addScope(Calendar::CALENDAR_EVENTS);
        $client->setAccessType('offline');
        $client->setPrompt('consent');

        return $client;
    }

    /**
     * Mendapatkan client Google dengan token valid milik user.
     */
    protected function clientFor(User $user): Client
    {
        $token = $user->googleToken()->first();

        if (! $token) {
            throw new \RuntimeException('Google Calendar belum terhubung.');
        }

        $client = $this->makeClient();
        $client->setAccessToken([
            'access_token' => $token->access_token,
            'refresh_token' => $token->refresh_token,
            'expires_in' => Carbon::now()->diffInSeconds($token->expires_at, false),
        ]);

        if ($client->isAccessTokenExpired()) {
            if (! $token->refresh_token) {
                throw new \RuntimeException('Refresh token tidak tersedia. Silakan hubungkan ulang Google Calendar.');
            }

            $client->fetchAccessTokenWithRefreshToken($token->refresh_token);
            $newAccessToken = $client->getAccessToken();

            if (! is_array($newAccessToken) || isset($newAccessToken['error'])) {
                throw new \RuntimeException('Gagal memperbarui token Google Calendar. Silakan hubungkan ulang.');
            }

            $token->update([
                'access_token' => $newAccessToken['access_token'],
                'refresh_token' => $newAccessToken['refresh_token'] ?? $token->refresh_token,
                'expires_at' => Carbon::now()->addSeconds((int) ($newAccessToken['expires_in'] ?? 3600)),
            ]);
        }

        return $client;
    }

    public function getCalendarService(User $user): Calendar
    {
        return new Calendar($this->clientFor($user));
    }

    /**
     * Membuat event tugas di Google Calendar.
     */
    public function createEvent(User $user, Task $task): ?string
    {
        $calendar = $this->getCalendarService($user);
        $createdEvent = $calendar->events->insert('primary', $this->buildEvent($task));

        return $createdEvent->id;
    }

    /**
     * Memperbarui event di Google Calendar.
     */
    public function updateEvent(User $user, Task $task): ?string
    {
        if (! $task->google_event_id) {
            return null;
        }

        $calendar = $this->getCalendarService($user);

        try {
            $updatedEvent = $calendar->events->update('primary', $task->google_event_id, $this->buildEvent($task));

            return $updatedEvent->id;
        } catch (\Google\Service\Exception $e) {
            if ($e->getCode() === 404) {
                return $this->createEvent($user, $task);
            }

            throw $e;
        }
    }

    /**
     * Menghapus event dari Google Calendar.
     */
    public function deleteEvent(User $user, string $eventId): void
    {
        $calendar = $this->getCalendarService($user);
        $calendar->events->delete('primary', $eventId);
    }

    /**
     * Membangun object Event Google Calendar dari Task.
     */
    protected function buildEvent(Task $task): Event
    {
        $event = new Event;
        $event->setSummary('[Carin] '.$task->title);

        $description = HtmlSanitizer::toText($task->description ?? '');
        if ($task->status === 'done') {
            $description = '[SELESAI] '.$description;
        }

        // Tambahkan checklist subtask jika ada
        $rootSubtasks = $task->subtasks()->whereNull('parent_id')->with('children')->get();
        if ($rootSubtasks->count() > 0) {
            $description .= "\n\nChecklist:\n".$this->buildChecklistString($rootSubtasks);
        }

        $description .= "\n\nPrioritas: ".ucfirst($task->priority);
        $description .= "\nStatus: ".ucfirst($task->status);

        $event->setDescription($description);

        $timezone = 'Asia/Jakarta';

        if ($task->deadline_time) {
            $dateStr = $task->deadline_date instanceof Carbon
                ? $task->deadline_date->format('Y-m-d')
                : $task->deadline_date;
            $startDateTime = Carbon::parse($dateStr.' '.$task->deadline_time, $timezone);
            $endDateTime = (clone $startDateTime)->addMinutes(30);

            $event->setStart(new EventDateTime([
                'dateTime' => $startDateTime->format('c'),
                'timeZone' => $timezone,
            ]));
            $event->setEnd(new EventDateTime([
                'dateTime' => $endDateTime->format('c'),
                'timeZone' => $timezone,
            ]));
        } else {
            $startDate = Carbon::parse($task->deadline_date, $timezone)->startOfDay();
            $endDate = (clone $startDate)->addDay();

            $event->setStart(new EventDateTime([
                'date' => $startDate->format('Y-m-d'),
                'timeZone' => $timezone,
            ]));
            $event->setEnd(new EventDateTime([
                'date' => $endDate->format('Y-m-d'),
                'timeZone' => $timezone,
            ]));
        }

        // Tambahkan RRULE untuk tugas berulang (hanya parent, bukan instance)
        if ($task->is_recurring && ! $task->is_recurring_instance) {
            $rrule = app(RecurringTaskService::class)->buildRrule($task);
            if ($rrule) {
                $event->setRecurrence(['RRULE:'.$rrule]);
            }
        }

        $reminders = new EventReminders;
        $reminders->setUseDefault(false);

        $h1 = new EventReminder;
        $h1->setMethod('popup');
        $h1->setMinutes(1440);

        $h2 = new EventReminder;
        $h2->setMethod('popup');
        $h2->setMinutes(120);

        $reminders->setOverrides([$h1, $h2]);
        $event->setReminders($reminders);

        return $event;
    }

    protected function buildChecklistString($subtasks, int $indent = 0): string
    {
        $lines = [];
        foreach ($subtasks as $sub) {
            $prefix = str_repeat('  ', $indent).($sub->is_completed ? '☑ ' : '☐ ');
            $line = $prefix.$sub->title;
            if ($sub->deadline_date) {
                $line .= ' (target: '.Carbon::parse($sub->deadline_date, 'Asia/Jakarta')->format('d M Y');
                if ($sub->deadline_time) {
                    $line .= ' '.$sub->deadline_time.' WIB';
                }
                $line .= ')';
            }
            $lines[] = $line;
            if ($sub->children->count() > 0) {
                $lines[] = $this->buildChecklistString($sub->children, $indent + 1);
            }
        }

        return implode("\n", $lines);
    }

    public function isConnected(User $user): bool
    {
        return $user->googleToken()->exists();
    }

    /**
     * Mendapatkan info koneksi untuk tampilan UI.
     */
    public function getConnectionInfo(User $user): array
    {
        if (! $user->googleToken()->exists()) {
            return [
                'connected' => false,
                'email' => null,
                'calendar_id' => null,
                'error' => 'Google Calendar belum terhubung',
            ];
        }

        try {
            $this->clientFor($user);

            return [
                'connected' => true,
                'email' => $user->email,
                'calendar_id' => $user->googleToken()->value('calendar_id'),
            ];
        } catch (\Exception $e) {
            Log::warning('Gagal memeriksa koneksi Google Calendar: '.$e->getMessage());

            return [
                'connected' => false,
                'email' => null,
                'calendar_id' => null,
                'error' => 'Koneksi Google Calendar bermasalah. Silakan hubungkan ulang.',
            ];
        }
    }

    /**
     * Memutus koneksi Google Calendar milik user.
     */
    public function disconnect(User $user): void
    {
        $user->googleToken()->delete();
    }

    /**
     * Sinkronisasi manual seluruh tugas aktif milik user: membuat event yang belum ada
     * dan memperbarui event lama agar memiliki reminders override.
     */
    public function syncAll(User $user): array
    {
        $this->clientFor($user);

        $tasks = $user->tasks()
            ->whereNotNull('deadline_date')
            ->where('status', '!=', 'done')
            ->get();

        $success = 0;
        $failed = 0;
        $errors = [];

        foreach ($tasks as $task) {
            try {
                if ($task->google_event_id) {
                    $this->updateEvent($user, $task);
                    $this->activityService->log($task, 'google_synced', 'Event Google Calendar diperbarui');
                } else {
                    $eventId = $this->createEvent($user, $task);
                    if ($eventId) {
                        $task->update(['google_event_id' => $eventId]);
                        $this->activityService->log($task, 'google_synced', 'Tersinkron ke Google Calendar');
                    }
                }
                $success++;
            } catch (\Exception $e) {
                $failed++;
                $errors[] = [
                    'task_id' => $task->id,
                    'task_title' => $task->title,
                    'error' => $e->getMessage(),
                ];
                Log::error('Gagal sinkronisasi tugas ke Google Calendar', [
                    'task_id' => $task->id,
                    'task_title' => $task->title,
                    'error' => $e->getMessage(),
                ]);
            }
        }

        return [
            'success' => $success,
            'failed' => $failed,
            'errors' => $errors,
        ];
    }
}
