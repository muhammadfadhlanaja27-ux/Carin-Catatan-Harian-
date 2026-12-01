<?php

namespace App\Services;

use App\Models\GoogleToken;
use App\Models\Task;
use Carbon\Carbon;
use Google\Client;
use Google\Service\Calendar;
use Google\Service\Calendar\Event;
use Google\Service\Calendar\EventDateTime;
use Illuminate\Support\Facades\Log;

class GoogleCalendarService
{
    protected Client $client;
    protected Calendar $calendar;
    protected GoogleToken $token;

    public function __construct()
    {
        $this->client = new Client();
        $this->client->setClientId(config('services.google.client_id'));
        $this->client->setClientSecret(config('services.google.client_secret'));
        $this->client->setRedirectUri(config('services.google.redirect_uri'));
        $this->client->addScope(Calendar::CALENDAR_EVENTS);
        $this->client->setAccessType('offline');
        $this->client->setPrompt('consent');
    }

    /**
     * Mendapatkan URL otorisasi untuk memulai alur OAuth.
     */
    public function getAuthUrl(): string
    {
        return $this->client->createAuthUrl();
    }

    /**
     * Menyimpan token dari authorization code.
     */
    public function storeToken(string $code): GoogleToken
    {
        $this->client->fetchAccessTokenWithAuthCode($code);
        $accessToken = $this->client->getAccessToken();

        $tokenData = [
            'access_token' => $accessToken['access_token'],
            'refresh_token' => $accessToken['refresh_token'] ?? null,
            'expires_at' => Carbon::now()->addSeconds($accessToken['expires_in']),
            'calendar_id' => 'primary',
            'email' => $this->getUserEmail($accessToken['access_token']),
        ];

        // Simpan atau perbarui token (single-user app, hanya 1 record)
        $token = GoogleToken::updateOrCreate(
            ['id' => 1],
            $tokenData
        );

        return $token;
    }

    /**
     * Memeriksa apakah token masih valid, jika tidak refresh otomatis.
     */
    protected function ensureValidToken(): void
    {
        $token = GoogleToken::first();

        if (!$token) {
            throw new \Exception('Google Calendar belum terhubung.');
        }

        $this->client->setAccessToken([
            'access_token' => $token->access_token,
            'refresh_token' => $token->refresh_token,
            'expires_in' => $token->expires_at->diffInSeconds(Carbon::now()),
        ]);

        if ($this->client->isAccessTokenExpired()) {
            if (!$token->refresh_token) {
                throw new \Exception('Refresh token tidak tersedia. Silakan hubungkan ulang Google Calendar.');
            }

            $this->client->fetchAccessTokenWithRefreshToken($token->refresh_token);
            $newAccessToken = $this->client->getAccessToken();

            $token->update([
                'access_token' => $newAccessToken['access_token'],
                'expires_at' => Carbon::now()->addSeconds($newAccessToken['expires_in']),
            ]);
        }

        $this->token = $token;
    }

    /**
     * Mendapatkan instance Google Calendar Service dengan token valid.
     */
    public function getCalendarService(): Calendar
    {
        $this->ensureValidToken();
        return new Calendar($this->client);
    }

    /**
     * Mendapatkan email pengguna dari access token.
     */
    protected function getUserEmail(string $accessToken): ?string
    {
        try {
            $this->client->setAccessToken($accessToken);
            $oauth2 = new \Google\Service\Oauth2($this->client);
            $userInfo = $oauth2->userinfo->get();
            return $userInfo->email;
        } catch (\Exception $e) {
            Log::warning('Gagal mendapatkan email Google: ' . $e->getMessage());
            return null;
        }
    }

    /**
     * Membuat event tugas di Google Calendar.
     */
    public function createEvent(Task $task): ?string
    {
        $calendar = $this->getCalendarService();
        $event = $this->buildEvent($task);

        $createdEvent = $calendar->events->insert('primary', $event);

        return $createdEvent->id;
    }

    /**
     * Memperbarui event di Google Calendar.
     */
    public function updateEvent(Task $task): ?string
    {
        if (!$task->google_event_id) {
            return null;
        }

        $calendar = $this->getCalendarService();
        $event = $this->buildEvent($task);

        try {
            $updatedEvent = $calendar->events->update('primary', $task->google_event_id, $event);
            return $updatedEvent->id;
        } catch (\Google\Service\Exception $e) {
            if ($e->getCode() === 404) {
                // Event tidak ditemukan, coba buat baru
                return $this->createEvent($task);
            }
            throw $e;
        }
    }

    /**
     * Menghapus event dari Google Calendar.
     */
    public function deleteEvent(string $eventId): void
    {
        $calendar = $this->getCalendarService();
        $calendar->events->delete('primary', $eventId);
    }

    /**
     * Membangun object Event Google Calendar dari Task.
     */
    protected function buildEvent(Task $task): Event
    {
        $event = new Event();
        $event->setSummary('[Carin] ' . $task->title);
        
        $description = $task->description ?? '';
        if ($task->status === 'done') {
            $description = '[SELESAI] ' . $description;
        }
        $description .= "\n\nPrioritas: " . ucfirst($task->priority);
        $description .= "\nStatus: " . ucfirst($task->status);
        
        $event->setDescription($description);

        $timezone = 'Asia/Jakarta';

        if ($task->deadline_time) {
            // Event dengan jam spesifik
            $startDateTime = Carbon::parse($task->deadline_date . ' ' . $task->deadline_time, 'Asia/Jakarta');
            $endDateTime = (clone $startDateTime)->addMinutes(30); // Durasi default 30 menit

            $event->setStart(new EventDateTime([
                'dateTime' => $startDateTime->format('c'),
                'timeZone' => $timezone,
            ]));
            $event->setEnd(new EventDateTime([
                'dateTime' => $endDateTime->format('c'),
                'timeZone' => $timezone,
            ]));
        } else {
            // All-day event - gunakan date tanpa time, start = date, end = date + 1 day
            $startDate = Carbon::parse($task->deadline_date, 'Asia/Jakarta')->startOfDay();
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

        return $event;
    }

    /**
     * Mengecek apakah Google Calendar sudah terhubung.
     */
    public function isConnected(): bool
    {
        $token = GoogleToken::first();
        return $token !== null;
    }

    /**
     * Mendapatkan info koneksi untuk tampilan UI.
     */
    public function getConnectionInfo(): array
    {
        $token = GoogleToken::first();
        
        if (!$token) {
            return [
                'connected' => false,
                'email' => null,
                'calendar_id' => null,
                'error' => 'Google Calendar belum terhubung',
            ];
        }

        // Cek apakah token masih valid (belum expired)
        $this->client->setAccessToken([
            'access_token' => $token->access_token,
            'refresh_token' => $token->refresh_token,
            'expires_in' => $token->expires_at->diffInSeconds(Carbon::now()),
        ]);

        if ($this->client->isAccessTokenExpired()) {
            // Token expired, coba refresh
            if (!$token->refresh_token) {
                return [
                    'connected' => false,
                    'email' => null,
                    'calendar_id' => null,
                    'error' => 'Token kedaluwarsa dan tidak ada refresh token. Silakan hubungkan ulang.',
                ];
            }

            try {
                $this->client->fetchAccessTokenWithRefreshToken($token->refresh_token);
                $newAccessToken = $this->client->getAccessToken();
                
                $token->update([
                    'access_token' => $newAccessToken['access_token'],
                    'expires_at' => Carbon::now()->addSeconds($newAccessToken['expires_in']),
                ]);
            } catch (\Exception $e) {
                return [
                    'connected' => false,
                    'email' => null,
                    'calendar_id' => null,
                    'error' => 'Gagal refresh token: ' . $e->getMessage(),
                ];
            }
        }

        return [
            'connected' => true,
            'email' => $token->email,
            'calendar_id' => $token->calendar_id,
        ];
    }

    /**
     * Memutus koneksi Google Calendar.
     */
    public function disconnect(): void
    {
        GoogleToken::truncate();
    }

    /**
     * Sinkronisasi manual seluruh tugas aktif yang belum punya google_event_id.
     */
    public function syncAll(): array
    {
        $this->ensureValidToken();
        
        $tasks = Task::whereNull('google_event_id')
            ->whereNotNull('deadline_date')
            ->where('status', '!=', 'done')
            ->get();

        $success = 0;
        $failed = 0;
        $errors = [];

        foreach ($tasks as $task) {
            try {
                $eventId = $this->createEvent($task);
                if ($eventId) {
                    $task->update(['google_event_id' => $eventId]);
                    $success++;
                }
            } catch (\Exception $e) {
                $failed++;
                $errors[] = [
                    'task_id' => $task->id,
                    'task_title' => $task->title,
                    'error' => $e->getMessage(),
                ];
                // Log error untuk debugging
                \Log::error('Gagal sinkronisasi tugas ke Google Calendar', [
                    'task_id' => $task->id,
                    'task_title' => $task->title,
                    'error' => $e->getMessage(),
                    'trace' => $e->getTraceAsString(),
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