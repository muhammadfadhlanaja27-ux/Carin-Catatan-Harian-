<?php

namespace Tests\Feature;

use App\Models\CustomHoliday;
use App\Models\NotificationPreference;
use App\Models\User;
use App\Services\WebPushService;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Tests\TestCase;

class SendJournalReminderTest extends TestCase
{
    use RefreshDatabase;

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function makeUserWithSubscription(string $reminderTime = '17:00'): User
    {
        $user = User::factory()->create();
        $user->notificationPreference()->create(['journal_reminder_time' => $reminderTime]);
        $user->pushSubscriptions()->create([
            'endpoint' => 'https://push.example.com/'.$user->id,
            'p256dh' => 'key',
            'auth' => 'auth',
        ]);

        return $user;
    }

    public function test_sends_on_weekday_within_window_and_only_once(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-07 17:00:00', 'Asia/Jakarta'));
        $user = $this->makeUserWithSubscription();

        $this->mock(WebPushService::class, function ($mock) use ($user) {
            $mock->shouldReceive('send')
                ->once()
                ->withArgs(fn ($target, $payload) => $target->is($user) && $payload['title'] === 'Pengingat Jurnal Harian')
                ->andReturn(1);
        });

        Artisan::call('notifications:journal');

        $this->assertSame(
            '2026-12-07',
            NotificationPreference::where('user_id', $user->id)->first()->last_journal_reminder_date?->toDateString()
        );

        Artisan::call('notifications:journal');
        $this->assertSame(
            '2026-12-07',
            NotificationPreference::where('user_id', $user->id)->first()->last_journal_reminder_date?->toDateString()
        );
    }

    public function test_sends_within_five_minute_window(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-07 17:03:00', 'Asia/Jakarta'));
        $this->makeUserWithSubscription();

        $this->mock(WebPushService::class, function ($mock) {
            $mock->shouldReceive('send')->once()->andReturn(1);
        });

        Artisan::call('notifications:journal');

        $this->assertTrue(
            NotificationPreference::first()->last_journal_reminder_date?->isSameDay('2026-12-07')
        );
    }

    public function test_skips_weekend(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-05 17:00:00', 'Asia/Jakarta')); // Sabtu
        $this->makeUserWithSubscription();

        $this->mock(WebPushService::class, function ($mock) {
            $mock->shouldReceive('send')->never();
        });

        Artisan::call('notifications:journal');

        $this->assertNull(NotificationPreference::first()->last_journal_reminder_date);
    }

    public function test_skips_when_journal_already_exists_and_marks_date(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-07 17:00:00', 'Asia/Jakarta'));
        $user = $this->makeUserWithSubscription();
        $user->journals()->create([
            'activity_date' => '2026-12-07',
            'title' => 'Sudah dicatat',
            'description' => 'Rincian',
        ]);

        $this->mock(WebPushService::class, function ($mock) {
            $mock->shouldReceive('send')->never();
        });

        Artisan::call('notifications:journal');

        $this->assertSame(
            '2026-12-07',
            NotificationPreference::where('user_id', $user->id)->first()->last_journal_reminder_date?->toDateString()
        );
    }

    public function test_skips_without_subscription(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-07 17:00:00', 'Asia/Jakarta'));
        $user = User::factory()->create();
        $user->notificationPreference()->create(['journal_reminder_time' => '17:00']);

        $this->mock(WebPushService::class, function ($mock) {
            $mock->shouldReceive('send')->never();
        });

        Artisan::call('notifications:journal');

        $this->assertNull(NotificationPreference::where('user_id', $user->id)->first()->last_journal_reminder_date);
    }

    public function test_skips_user_with_custom_holiday_today(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-07 17:00:00', 'Asia/Jakarta')); // Senin
        $holidayUser = $this->makeUserWithSubscription();
        $normalUser = $this->makeUserWithSubscription();
        CustomHoliday::create(['user_id' => $holidayUser->id, 'date' => '2026-12-07']);

        // Catat setiap user yang dikirim push; tanpa exception yang bisa ditelan try/catch pada command.
        $sentTo = [];
        $this->mock(WebPushService::class, function ($mock) use (&$sentTo) {
            $mock->shouldReceive('send')->andReturnUsing(function ($target) use (&$sentTo) {
                $sentTo[] = $target->id;
                return 1;
            });
        });

        Artisan::call('notifications:journal');

        $this->assertSame([$normalUser->id], $sentTo);
        $this->assertNull(NotificationPreference::where('user_id', $holidayUser->id)->first()->last_journal_reminder_date);
        $this->assertNotNull(NotificationPreference::where('user_id', $normalUser->id)->first()->last_journal_reminder_date);
    }

    public function test_skips_outside_window_and_disabled_preference(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-07 18:00:00', 'Asia/Jakarta'));
        $this->makeUserWithSubscription();

        $this->mock(WebPushService::class, function ($mock) {
            $mock->shouldReceive('send')->never();
        });

        Artisan::call('notifications:journal');
        $this->assertNull(NotificationPreference::first()->last_journal_reminder_date);

        Carbon::setTestNow(Carbon::parse('2026-12-07 17:00:00', 'Asia/Jakarta'));
        NotificationPreference::first()->update(['journal_reminder_enabled' => false]);

        Artisan::call('notifications:journal');
        $this->assertNull(NotificationPreference::first()->fresh()->last_journal_reminder_date);
    }
}
