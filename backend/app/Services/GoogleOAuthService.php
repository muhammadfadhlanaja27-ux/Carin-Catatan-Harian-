<?php

namespace App\Services;

use App\Models\GoogleToken;
use App\Models\Journal;
use App\Models\Tag;
use App\Models\Task;
use App\Models\User;
use Carbon\Carbon;
use Google\Client;
use Google\Service\Oauth2;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class GoogleOAuthService
{
    public function getAuthUrl(string $state): string
    {
        $client = $this->makeClient();
        $client->setState($state);

        return $client->createAuthUrl();
    }

    /**
     * Menukar authorization code, membuat/memperbarui user, dan menyimpan token Calendar.
     */
    public function handleCallback(string $code): User
    {
        $client = $this->makeClient();
        $client->fetchAccessTokenWithAuthCode($code);

        $accessToken = $client->getAccessToken();

        if (!is_array($accessToken) || isset($accessToken['error'])) {
            throw new \RuntimeException('Gagal menukar authorization code dengan Google.');
        }

        $profile = $this->getUserProfile($client, $accessToken);

        if (empty($profile['id']) || empty($profile['email'])) {
            throw new \RuntimeException('Profil Google tidak lengkap. Pastikan scope email dan profile disetujui.');
        }

        return DB::transaction(function () use ($profile, $accessToken) {
            $user = User::where('google_id', $profile['id'])->first()
                ?? User::where('email', $profile['email'])->first()
                ?? new User();

            $user->fill([
                'google_id' => $profile['id'],
                'name' => $profile['name'] ?: $profile['email'],
                'email' => $profile['email'],
                'avatar_url' => $profile['picture'] ?: null,
                'email_verified_at' => $user->email_verified_at ?: now(),
            ]);
            $user->save();

            $this->claimLegacyData($user);
            $this->storeToken($user, $accessToken);

            return $user;
        });
    }

    public function storeToken(User $user, array $accessToken): GoogleToken
    {
        $existing = $user->googleToken()->first();

        $refreshToken = $accessToken['refresh_token']
            ?? $existing?->refresh_token
            ?? null;

        return GoogleToken::updateOrCreate(
            ['user_id' => $user->id],
            [
                'access_token' => $accessToken['access_token'],
                'refresh_token' => $refreshToken,
                'expires_at' => Carbon::now()->addSeconds((int) ($accessToken['expires_in'] ?? 3600)),
                'calendar_id' => 'primary',
                'email' => $user->email,
            ]
        );
    }

    /**
     * Data lama tanpa user_id menjadi milik akun Google pertama yang login.
     */
    protected function claimLegacyData(User $user): void
    {
        if (User::whereNotNull('google_id')->count() !== 1) {
            return;
        }

        Task::whereNull('user_id')->update(['user_id' => $user->id]);
        Journal::whereNull('user_id')->update(['user_id' => $user->id]);
        Tag::whereNull('user_id')->update(['user_id' => $user->id]);
        GoogleToken::whereNull('user_id')->delete();
    }

    protected function makeClient(): Client
    {
        $client = new Client();
        $client->setClientId(config('services.google.client_id'));
        $client->setClientSecret(config('services.google.client_secret'));
        $client->setRedirectUri(config('services.google.redirect_uri'));
        $client->addScope([
            'openid',
            'email',
            'profile',
            'https://www.googleapis.com/auth/calendar.events',
        ]);
        $client->setAccessType('offline');
        $client->setPrompt('consent');
        $client->setIncludeGrantedScopes(true);

        return $client;
    }

    /**
     * @return array{id: string|null, email: string|null, name: string|null, picture: string|null}
     */
    protected function getUserProfile(Client $client, array $accessToken): array
    {
        try {
            $client->setAccessToken($accessToken);
            $oauth2 = new Oauth2($client);
            $info = $oauth2->userinfo->get();

            return [
                'id' => $info->getId(),
                'email' => $info->getEmail(),
                'name' => $info->getName(),
                'picture' => $info->getPicture(),
            ];
        } catch (\Exception $e) {
            Log::warning('Gagal mengambil profil Google: ' . $e->getMessage());

            return ['id' => null, 'email' => null, 'name' => null, 'picture' => null];
        }
    }
}
