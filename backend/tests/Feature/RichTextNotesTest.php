<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\HtmlSanitizer;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use PhpOffice\PhpSpreadsheet\IOFactory;
use Tests\TestCase;

/**
 * Uji catatan rich-text lewat controller asli (bukan mock), DB sqlite lokal
 * dari phpunit.xml (DB_CONNECTION=sqlite, DB_DATABASE=:memory:).
 */
class RichTextNotesTest extends TestCase
{
    use RefreshDatabase;

    protected User $user;

    private const DANGEROUS = '<p onclick="alert(1)" style="color:red">Aman<script>alert(2)</script>'
        . '<img src=x onerror=alert(3)></p><iframe src="javascript:alert(4)"></iframe>'
        . '<a href="javascript:alert(5)">tautan</a><strong class="x" id="y">tebal</strong>';

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create();
        Sanctum::actingAs($this->user);
    }

    private function createJournal(array $override = [])
    {
        return $this->postJson('/api/v1/journals', array_merge([
            'activity_date' => '2026-12-11',
            'title' => 'Jurnal Uji',
            'description' => '<p>Isi.</p>',
        ], $override));
    }

    public function test_journal_legacy_plain_text_is_stored_unchanged(): void
    {
        $plain = "Baris pertama\nbaris kedua <b>literal</b> & ampersand";

        $response = $this->createJournal(['description' => $plain]);

        $response->assertStatus(201);
        $this->assertSame($plain, $response->json('data.description'));
        $this->assertSame($plain, $this->user->journals()->first()->description);
    }

    public function test_journal_valid_html_is_sanitized_and_not_escaped(): void
    {
        $html = '<h2>Judul</h2><p>Paragraf dengan <strong>tebal</strong>.</p>'
            . '<ul><li><p>Poin</p></li></ul><p><a href="https://example.com">tautan</a></p>';

        $response = $this->createJournal(['description' => $html]);

        $response->assertStatus(201);
        $stored = $this->user->journals()->first()->description;
        $this->assertStringContainsString('<h2>Judul</h2>', $stored);
        $this->assertStringContainsString('<strong>tebal</strong>', $stored);
        $this->assertStringContainsString('<li>', $stored);
        $this->assertStringContainsString('href="https://example.com"', $stored);
        $this->assertStringContainsString('rel="noopener noreferrer"', $stored);
        $this->assertStringContainsString('target="_blank"', $stored);
        $this->assertStringNotContainsString('&lt;p&gt;', $stored);
    }

    public function test_journal_dangerous_html_is_stripped(): void
    {
        $response = $this->createJournal(['description' => self::DANGEROUS]);

        $response->assertStatus(201);
        $stored = $this->user->journals()->first()->description;

        $this->assertStringContainsString('<p>Aman</p>', $stored);
        $this->assertStringContainsString('<strong>tebal</strong>', $stored);
        foreach (['<script', '<img', '<iframe', 'onclick', 'onerror', 'style=', 'class=', 'id=', 'javascript:'] as $needle) {
            $this->assertStringNotContainsString($needle, $stored, 'Masih ada: ' . $needle);
        }
    }

    public function test_journal_rejects_blank_notes(): void
    {
        foreach (['<p></p>', '<p><br></p>', '<p>&nbsp;</p>', '<ul><li><p></p></li></ul>', '   '] as $blank) {
            $response = $this->createJournal(['title' => 'Kosong', 'description' => $blank]);
            $response->assertStatus(422);
            $response->assertJsonValidationErrors('description');
        }

        $this->assertSame(0, $this->user->journals()->count());
    }

    public function test_journal_rejects_note_over_30000_characters(): void
    {
        $this->createJournal(['description' => '<p>' . str_repeat('a', 29980) . '</p>'])
            ->assertStatus(201);
        $this->assertGreaterThan(29980, strlen($this->user->journals()->first()->description));

        $this->createJournal(['description' => '<p>' . str_repeat('a', 30000) . '</p>'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('description');
    }

    public function test_journal_keeps_utf8_and_emoji(): void
    {
        $text = '<p>Halo dunia 👋 — émoji 😀, aksen éüñ, Cina 中文, ₽ €.</p>';

        $response = $this->createJournal(['description' => $text]);

        $response->assertStatus(201);
        $this->assertSame($text, $this->user->journals()->first()->description);

        $plain = 'Teks biasa 👋 emoji 😀 dan é';
        $this->createJournal(['description' => $plain])->assertStatus(201);
        $this->assertSame($plain, $this->user->journals()->orderByDesc('id')->first()->description);
    }

    public function test_journal_update_sanitizes_and_rejects_blank(): void
    {
        $this->createJournal(['description' => '<p>Awal.</p>'])->assertStatus(201);
        $journal = $this->user->journals()->first();

        $this->putJson('/api/v1/journals/' . $journal->id, ['description' => self::DANGEROUS])
            ->assertStatus(200);
        $this->assertStringNotContainsString('<script', (string) $journal->fresh()->description);

        $this->putJson('/api/v1/journals/' . $journal->id, ['description' => '<p></p>'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('description');
        $this->assertStringContainsString('Aman', (string) $journal->fresh()->description);
    }

    public function test_journal_issue_and_solution_blank_become_null(): void
    {
        $this->createJournal([
            'description' => '<p>Isi.</p>',
            'issue' => '<p></p>',
            'solution' => '   ',
        ])->assertStatus(201);

        $journal = $this->user->journals()->first();
        $this->assertNull($journal->issue);
        $this->assertNull($journal->solution);

        $this->createJournal([
            'description' => '<p>Isi dua.</p>',
            'issue' => 'Server down',
            'solution' => '<p onclick="x()">Restart</p>',
        ])->assertStatus(201);

        $second = $this->user->journals()->orderByDesc('id')->first();
        $this->assertSame('Server down', $second->issue);
        $this->assertSame('Restart', $second->solution);
        $this->assertStringNotContainsString('onclick', (string) $second->solution);
    }

    public function test_task_description_is_optional_sanitized_and_limited(): void
    {
        $this->postJson('/api/v1/tasks', ['title' => 'Tugas kosong', 'description' => '<p></p>'])
            ->assertStatus(201);
        $this->assertNull($this->user->tasks()->first()->description);

        $this->postJson('/api/v1/tasks', ['title' => 'Tugas bahaya', 'description' => self::DANGEROUS])
            ->assertStatus(201);
        $stored = $this->user->tasks()->orderByDesc('id')->first()->description;
        $this->assertStringNotContainsString('<script', (string) $stored);
        $this->assertStringContainsString('<strong>tebal</strong>', (string) $stored);

        $this->postJson('/api/v1/tasks', ['title' => 'Tugas panjang', 'description' => '<p>' . str_repeat('a', 30000) . '</p>'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('description');

        $task = $this->user->tasks()->orderByDesc('id')->first();
        $this->putJson('/api/v1/tasks/' . $task->id, ['description' => '<p>Baru <em>miring</em></p>'])
            ->assertStatus(200);
        $this->assertSame('<p>Baru <em>miring</em></p>', $task->fresh()->description);

        $this->putJson('/api/v1/tasks/' . $task->id, ['description' => '<p></p>'])
            ->assertStatus(200);
        $this->assertNull($task->fresh()->description);
    }

    public function test_search_matches_title_and_html_body(): void
    {
        $this->createJournal(['title' => 'Rapat sprint', 'description' => '<p>Rencana rilis.</p>']);
        $this->createJournal(['title' => 'Lain', 'description' => '<h2>Pembahasan</h2><p>Kata kunci unik ada di sini.</p>']);

        $byTitle = $this->getJson('/api/v1/journals?search=Rapat');
        $byTitle->assertStatus(200);
        $this->assertCount(1, $byTitle->json('data'));
        $this->assertSame('Rapat sprint', $byTitle->json('data.0.title'));

        $byHtmlBody = $this->getJson('/api/v1/journals?search=kunci unik');
        $byHtmlBody->assertStatus(200);
        $this->assertCount(1, $byHtmlBody->json('data'));

        // Keterbatasan yang diketahui: LIKE berjalan di kolom mentah, jadi
        // markup ikut terhitung dan tag memutus frasa lintas blok.
        $this->assertCount(1, $this->getJson('/api/v1/journals?search=Pembahasan')->json('data'));
        $this->assertCount(0, $this->getJson('/api/v1/journals?search=Pembahasan Kata')->json('data'));
    }

    public function test_excel_export_writes_html_notes_as_separate_plain_lines(): void
    {
        $this->createJournal([
            'description' => '<p>Paragraf satu.</p><p>Paragraf dua.</p><ul><li><p>Poin A</p></li></ul>',
        ])->assertStatus(201);

        $this->postJson('/api/v1/tasks', [
            'title' => 'Tugas rekap',
            'description' => '<p>Catatan tugas satu.</p><p>Catatan tugas dua.</p>',
        ])->assertStatus(201);

        $response = $this->get('/api/v1/recaps/export?period=monthly&date=2026-12-11');
        $response->assertStatus(200);
        $this->assertStringContainsString('spreadsheetml', (string) $response->headers->get('content-type'));

        $path = tempnam(sys_get_temp_dir(), 'recap') . '.xlsx';
        file_put_contents($path, $response->streamedContent() ?: $response->getContent());
        $book = IOFactory::load($path);
        $cells = [];
        foreach ($book->getAllSheets() as $sheet) {
            foreach ($sheet->getRowIterator() as $row) {
                foreach ($row->getCellIterator() as $cell) {
                    $cells[] = (string) $cell->getValue();
                }
            }
        }
        @unlink($path);
        $all = implode("\n", $cells);

        $this->assertStringContainsString('Paragraf satu.', $all);
        $this->assertStringContainsString('Paragraf dua.', $all);
        $this->assertStringContainsString('Poin A', $all);
        $this->assertStringContainsString('Catatan tugas satu.', $all);
        $this->assertStringNotContainsString('<p>', $all);
        $this->assertStringNotContainsString('</p>', $all);
        // Dua paragraf tidak boleh menyatu jadi satu baris.
        $this->assertMatchesRegularExpression('/Paragraf satu\.\R+Paragraf dua\./u', $all);
    }

    public function test_google_calendar_text_helper_needs_no_google_api(): void
    {
        $this->postJson('/api/v1/tasks', [
            'title' => 'Tugas kalender',
            'description' => '<h2>Agenda</h2><p>Baris satu.</p><p>Baris dua &amp; selesai.</p>',
        ])->assertStatus(201);

        $task = $this->user->tasks()->first();
        $text = HtmlSanitizer::toText($task->description);

        $this->assertSame("Agenda\nBaris satu.\nBaris dua & selesai.", $text);
        $this->assertStringNotContainsString('<', $text);
        // GoogleCalendarService memakai helper ini (baris 131), tidak memanggil API di tes.
        $this->assertStringContainsString(
            'HtmlSanitizer::toText',
            file_get_contents(base_path('app/Services/GoogleCalendarService.php'))
        );
    }
}
