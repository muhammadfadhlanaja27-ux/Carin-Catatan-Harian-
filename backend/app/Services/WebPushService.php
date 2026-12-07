<?php

namespace App\Services;

use App\Models\User;
use Minishlink\WebPush\Subscription;
use Minishlink\WebPush\WebPush;
use RuntimeException;

class WebPushService
{
    /**
     * @return int jumlah subscription yang berhasil dikirim
     */
    public function send(User $user, array $payload): int
    {
        $subscriptions = $user->pushSubscriptions()->get();

        if ($subscriptions->isEmpty()) {
            return 0;
        }

        $auth = $this->vapidAuth();
        $webPush = new WebPush($auth);
        $json = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        $sent = 0;

        foreach ($subscriptions as $subscription) {
            try {
                $pushSubscription = Subscription::create([
                    'endpoint' => $subscription->endpoint,
                    'publicKey' => $subscription->p256dh,
                    'auth' => $subscription->auth,
                ]);

                $report = $webPush->sendOneNotification($pushSubscription, $json);

                if ($report->isSubscriptionExpired()) {
                    $subscription->delete();

                    continue;
                }

                if ($report->isSuccess()) {
                    $sent++;
                }
            } catch (\Throwable $e) {
                report($e);
            }
        }

        return $sent;
    }

    private function vapidAuth(): array
    {
        $publicKey = trim((string) config('services.push.vapid_public_key'));
        $privateKey = trim((string) config('services.push.vapid_private_key'));
        $subject = trim((string) config('services.push.vapid_subject')) ?: 'mailto:admin@carin.local';

        if (! $publicKey || ! $privateKey) {
            throw new RuntimeException('VAPID belum dikonfigurasi di .env');
        }

        return [
            'VAPID' => [
                'subject' => $subject,
                'publicKey' => $publicKey,
                'privateKey' => $privateKey,
            ],
        ];
    }
}
