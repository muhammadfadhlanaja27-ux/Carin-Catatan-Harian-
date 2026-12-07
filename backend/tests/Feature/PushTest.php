<?php

namespace Tests\Feature;

use App\Models\PushSubscription;
use App\Models\User;
use App\Services\WebPushService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PushTest extends TestCase
{
    use RefreshDatabase;

    private const VAPID_PUBLIC_KEY = 'BAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQE';

    protected User $user;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create();
        Sanctum::actingAs($this->user);
        config([
            'services.push.vapid_public_key' => self::VAPID_PUBLIC_KEY,
            'services.push.vapid_private_key' => 'test-private-key',
        ]);
    }

    public function test_public_key_is_returned(): void
    {
        $this->getJson('/api/v1/push/public-key')
            ->assertOk()
            ->assertJsonPath('data.publicKey', self::VAPID_PUBLIC_KEY);
    }

    public function test_public_key_is_trimmed(): void
    {
        config(['services.push.vapid_public_key' => " \n".self::VAPID_PUBLIC_KEY."\n "]);

        $this->getJson('/api/v1/push/public-key')
            ->assertOk()
            ->assertJsonPath('data.publicKey', self::VAPID_PUBLIC_KEY);
    }

    public function test_public_key_returns_service_unavailable_when_key_invalid(): void
    {
        config(['services.push.vapid_public_key' => 'not-a-valid-vapid-key']);

        $this->getJson('/api/v1/push/public-key')->assertServiceUnavailable();
    }

    public function test_public_key_returns_service_unavailable_when_vapid_missing(): void
    {
        config(['services.push.vapid_public_key' => null]);

        $this->getJson('/api/v1/push/public-key')->assertServiceUnavailable();
    }

    public function test_public_key_returns_service_unavailable_when_private_key_missing(): void
    {
        config(['services.push.vapid_private_key' => null]);

        $this->getJson('/api/v1/push/public-key')->assertServiceUnavailable();
    }

    public function test_subscribe_upserts_own_subscription(): void
    {
        $payload = [
            'endpoint' => 'https://push.example.com/sub-1',
            'keys' => ['p256dh' => 'p256dh-key', 'auth' => 'auth-key'],
        ];

        $this->postJson('/api/v1/push/subscribe', $payload)
            ->assertOk()
            ->assertJsonPath('data.endpoint', 'https://push.example.com/sub-1');

        $this->assertDatabaseHas('push_subscriptions', [
            'user_id' => $this->user->id,
            'endpoint' => 'https://push.example.com/sub-1',
            'p256dh' => 'p256dh-key',
            'auth' => 'auth-key',
        ]);

        $payload['keys']['p256dh'] = 'updated-key';
        $this->postJson('/api/v1/push/subscribe', $payload)->assertOk();

        $this->assertSame(1, PushSubscription::where('endpoint', 'https://push.example.com/sub-1')->count());
        $this->assertDatabaseHas('push_subscriptions', ['p256dh' => 'updated-key']);
    }

    public function test_subscribe_rejects_endpoint_owned_by_other_user(): void
    {
        $other = User::factory()->create();
        $other->pushSubscriptions()->create([
            'endpoint' => 'https://push.example.com/other',
            'p256dh' => 'x',
            'auth' => 'y',
        ]);

        $this->postJson('/api/v1/push/subscribe', [
            'endpoint' => 'https://push.example.com/other',
            'keys' => ['p256dh' => 'a', 'auth' => 'b'],
        ])->assertUnprocessable();

        $this->assertDatabaseMissing('push_subscriptions', [
            'user_id' => $this->user->id,
            'endpoint' => 'https://push.example.com/other',
        ]);
    }

    public function test_subscribe_rejects_oversized_keys(): void
    {
        $this->postJson('/api/v1/push/subscribe', [
            'endpoint' => 'https://push.example.com/long',
            'keys' => ['p256dh' => str_repeat('a', 256), 'auth' => 'b'],
        ])->assertUnprocessable();
    }

    public function test_unsubscribe_is_idempotent_and_scoped_to_owner(): void
    {
        $this->user->pushSubscriptions()->create([
            'endpoint' => 'https://push.example.com/mine',
            'p256dh' => 'x',
            'auth' => 'y',
        ]);
        $other = User::factory()->create();
        $other->pushSubscriptions()->create([
            'endpoint' => 'https://push.example.com/theirs',
            'p256dh' => 'x',
            'auth' => 'y',
        ]);

        $this->postJson('/api/v1/push/unsubscribe', ['endpoint' => 'https://push.example.com/mine'])
            ->assertOk();
        $this->assertDatabaseMissing('push_subscriptions', ['endpoint' => 'https://push.example.com/mine']);

        $this->postJson('/api/v1/push/unsubscribe', ['endpoint' => 'https://push.example.com/theirs'])
            ->assertOk();
        $this->assertDatabaseHas('push_subscriptions', ['endpoint' => 'https://push.example.com/theirs']);

        $this->postJson('/api/v1/push/unsubscribe', ['endpoint' => 'https://push.example.com/mine'])
            ->assertOk();
    }

    public function test_test_notification_requires_subscription(): void
    {
        $this->postJson('/api/v1/push/test')->assertUnprocessable();
    }

    public function test_test_notification_sends_to_all_own_subscriptions(): void
    {
        $this->user->pushSubscriptions()->create([
            'endpoint' => 'https://push.example.com/a',
            'p256dh' => 'x',
            'auth' => 'y',
        ]);
        $this->user->pushSubscriptions()->create([
            'endpoint' => 'https://push.example.com/b',
            'p256dh' => 'x',
            'auth' => 'y',
        ]);

        $this->mock(WebPushService::class, function ($mock) {
            $mock->shouldReceive('send')
                ->once()
                ->withArgs(function ($user, $payload) {
                    return $user->is($this->user)
                        && $payload['title'] === 'Uji Notifikasi Carin';
                })
                ->andReturn(2);
        });

        $this->postJson('/api/v1/push/test')
            ->assertOk()
            ->assertJsonPath('data.sent', 2);
    }

    public function test_test_notification_fails_when_nothing_sent(): void
    {
        $this->user->pushSubscriptions()->create([
            'endpoint' => 'https://push.example.com/expired',
            'p256dh' => 'x',
            'auth' => 'y',
        ]);

        $this->mock(WebPushService::class, function ($mock) {
            $mock->shouldReceive('send')->once()->andReturn(0);
        });

        $this->postJson('/api/v1/push/test')->assertUnprocessable();
    }

    public function test_test_notification_returns_service_unavailable_when_vapid_missing(): void
    {
        config(['services.push.vapid_private_key' => null]);
        $this->user->pushSubscriptions()->create([
            'endpoint' => 'https://push.example.com/a',
            'p256dh' => 'x',
            'auth' => 'y',
        ]);

        $this->postJson('/api/v1/push/test')->assertServiceUnavailable();
    }
}
