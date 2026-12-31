<?php

namespace Tests\Feature;

use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DashboardStreakTest extends TestCase
{
    use RefreshDatabase;

    protected User $user;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create();
        Sanctum::actingAs($this->user);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function journalDaysAgo(int $days): void
    {
        $this->user->journals()->create([
            'activity_date' => Carbon::now('Asia/Jakarta')->subDays($days)->toDateString(),
            'title' => "Jurnal -{$days}",
            'description' => 'Isi jurnal uji',
        ]);
    }

    public function test_dashboard_returns_streak_current_and_best(): void
    {
        // 3 hari terakhir beruntun
        $this->journalDaysAgo(0);
        $this->journalDaysAgo(1);
        $this->journalDaysAgo(2);
        // rekor lama 5 hari
        foreach (range(30, 34) as $days) {
            $this->journalDaysAgo($days);
        }

        $this->getJson('/api/v1/dashboard')
            ->assertOk()
            ->assertJsonPath('data.streak.current', 3)
            ->assertJsonPath('data.streak.best', 5);
    }

    public function test_dashboard_streak_breaks_after_gap(): void
    {
        $this->journalDaysAgo(0); // hari ini
        $this->journalDaysAgo(2); // lusa — kemarin (1) kosong = selang 1 hari

        $this->getJson('/api/v1/dashboard')
            ->assertOk()
            ->assertJsonPath('data.streak.current', 1);
    }

    public function test_dashboard_heatmap_has_365_ordered_days(): void
    {
        $this->journalDaysAgo(0); // 1 jurnal hari ini

        $heatmap = $this->getJson('/api/v1/dashboard')->json('data.heatmap');

        $this->assertCount(365, $heatmap);

        $dates = array_column($heatmap, 'date');
        $today = Carbon::now('Asia/Jakarta')->toDateString();
        $this->assertSame(Carbon::now('Asia/Jakarta')->subDays(364)->toDateString(), $dates[0]);
        $this->assertSame($today, $dates[364]);
        $this->assertSame($dates, array_unique($dates)); // tanpa duplikat
        $sorted = $dates;
        sort($sorted);
        $this->assertSame($sorted, $dates); // urut naik

        $this->assertSame(1, $heatmap[364]['count']); // jurnal hari ini
        $this->assertSame(0, $heatmap[0]['count']);   // hari tanpa jurnal
    }

    public function test_dashboard_heatmap_respects_wib_midnight(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-06-15 00:15:00', 'Asia/Jakarta'));

        $this->user->journals()->create([
            'activity_date' => '2026-06-14', // kemarin WIB
            'title' => 'Jurnal kemarin',
            'description' => 'Tidak boleh masuk hitungan hari ini',
        ]);

        $response = $this->getJson('/api/v1/dashboard');
        $heatmap = $response->json('data.heatmap');

        $last = end($heatmap);
        $this->assertSame('2026-06-15', $last['date']); // hari ini menurut WIB
        $this->assertSame(0, $last['count']);           // jurnal kemarin tidak dihitung hari ini
        // hari ini kosong tapi kemarin ada → streak masih hidup
        $response->assertJsonPath('data.streak.current', 1);
    }
}
