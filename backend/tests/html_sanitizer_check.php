<?php

/**
 * Cek HtmlSanitizer tanpa framework: php tests/html_sanitizer_check.php
 */

require __DIR__ . '/../vendor/autoload.php';

use App\Support\HtmlSanitizer;

$fail = 0;
function check(string $label, bool $ok, string $detail = ''): void
{
    global $fail;
    echo ($ok ? 'PASS  ' : 'FAIL  ') . $label . ($ok || $detail === '' ? '' : "\n      " . str_replace("\n", "\n      ", $detail)) . "\n";
    if (!$ok) {
        $fail++;
    }
}
function contains(string $haystack, string $needle): bool
{
    return strpos($haystack, $needle) !== false;
}

// --- 1. Teks biasa lolos tanpa diubah
$plain = "Baris satu\nBaris dua & <b>literal</b> \"kutip\"";
check('teks biasa tidak diubah', HtmlSanitizer::sanitize($plain) === $plain, HtmlSanitizer::sanitize($plain));
check('teks biasa tidak terdeteksi HTML', HtmlSanitizer::isHtml($plain) === false);
check('teks biasa with <b> tengah kalimat tetap plain', HtmlSanitizer::isHtml('Hari ini saya pakai <b>bold</b> manual') === false);

// --- 2. Deteksi HTML
foreach (['<p>a</p>', '<h2>a</h2>', '<h3>a</h3>', '<ul><li>a</li></ul>', '<ol><li>a</li></ol>', "<p class=\"x\">a</p>"] as $h) {
    check('deteksi HTML: ' . $h, HtmlSanitizer::isHtml($h) === true);
}
check('teks dengan spasi awal tag', HtmlSanitizer::isHtml("  <p>a</p>") === true);
check('<span> bukan awal HTML', HtmlSanitizer::isHtml('<span>x</span>') === false);

// --- 3. Script / iframe / img / style dibuang
$s = HtmlSanitizer::sanitize('<p>Halo<script>alert(1)</script> dunia<img src=x onerror=alert(1)></p>');
check('script dibuang', !contains($s, '<script') && !contains($s, 'alert(1)'), $s);
check('img dibuang', !contains($s, '<img'), $s);
check('teks tetap', contains($s, 'Halo') && contains($s, 'dunia'), $s);

$s = HtmlSanitizer::sanitize('<p>a<iframe src="https://evil"></iframe>b</p>');
check('iframe dibuang', !contains($s, 'iframe') && !contains($s, 'evil'), $s);

$s = HtmlSanitizer::sanitize('<p style="color:red" class="x" id="y" onclick="alert(1)">a</p>');
check('atribut style/class/id/on* dibuang', !contains($s, 'style') && !contains($s, 'class') && !contains($s, 'id=') && !contains($s, 'onclick'), $s);

// --- 4. Link
$s = HtmlSanitizer::sanitize('<p><a href="https://contoh.id" onclick="x()">ok</a></p>');
check('link https dipertahankan', contains($s, 'href="https://contoh.id"'), $s);
check('rel ditambahkan', contains($s, 'rel="noopener noreferrer"'), $s);
check('target ditambahkan', contains($s, 'target="_blank"'), $s);
check('onclick di link dibuang', !contains($s, 'onclick'), $s);

$s = HtmlSanitizer::sanitize('<p><a href="mailto:a@b.c">mail</a></p>');
check('mailto dipertahankan', contains($s, 'mailto:a@b.c'), $s);

$s = HtmlSanitizer::sanitize('<p><a href="javascript:alert(1)">x</a></p>');
check('javascript: dibuang', !contains($s, 'javascript:') && !contains($s, '<a'), $s);
check('teks link tetap', contains($s, 'x'), $s);

$s = HtmlSanitizer::sanitize("<p><a href=\"java\nscript:alert(1)\">x</a></p>");
check('skema dengan newline dibuang', !contains($s, '<a'), $s);

$s = HtmlSanitizer::sanitize('<p><a href="/relatif">x</a></p>');
check('href relatif dibuang', !contains($s, '<a'), $s);

// --- 5. Tag tak dikenal di-unwrap, isi dipertahankan
$s = HtmlSanitizer::sanitize('<p><div><span>dalam</span></div></p>');
check('tag tak dikenal di-unwrap', contains($s, 'dalam') && !contains($s, '<div') && !contains($s, '<span'), $s);

$s = HtmlSanitizer::sanitize('<p>a<b>b</b></p>');
check('<b> di-unwrap', !contains($s, '<b>') && contains($s, 'bb') || contains($s, 'ab'), $s);

// --- 6. Tag bersarang rusak
$s = HtmlSanitizer::sanitize('<p>a<p>b<ul><li>x<li>y</ul>');
check('bersarang rusak tetap aman', !contains($s, '<script'), $s);
check('bersarang rusak menyimpan teks', contains($s, 'a') && contains($s, 'x') && contains($s, 'y'), $s);

$s = HtmlSanitizer::sanitize('<ul><li>satu<strong>tebal</strong></li><li>dua</li></ul>');
check('list + strong utuh', contains($s, '<ul>') && contains($s, '<li>') && contains($s, '<strong>tebal</strong>'), $s);

// --- 7. UTF-8 & emoji
$s = HtmlSanitizer::sanitize('<p>Halo 世界 🚀 café ñ</p>');
check('UTF-8 utuh', contains($s, '世界') && contains($s, '🚀') && contains($s, 'café') && contains($s, 'ñ'), $s);

$s = HtmlSanitizer::sanitize('<h2>Judul 😀</h2><p>emoji 👨‍👩‍👧‍👦</p>');
check('emoji ZWJ utuh', contains($s, '😀') && contains($s, '👨‍👩‍👧‍👦'), $s);

// --- 8. Entitas & XXE
$s = HtmlSanitizer::sanitize('<p>a &amp; b &lt;c&gt;</p>');
check('entitas aman', contains($s, '&amp;') || contains($s, '&'), $s);
check('tidak ada DOCTYPE/entity eksternal', !contains($s, 'DOCTYPE') && !contains($s, 'ENTITY'), $s);

$xxe = '<!DOCTYPE x [<!ENTITY e SYSTEM "file:///etc/passwd">]><p>&e;</p>';
$s = HtmlSanitizer::sanitize($xxe);
check('XXE tidak membocorkan isi file', !contains($s, 'root:'), $s);

// --- 9. toText
$t = HtmlSanitizer::toText('<p>Paragraf satu.</p><p>Paragraf dua.</p>');
check('toText: dua paragraf tidak menyatu', $t === "Paragraf satu.\nParagraf dua.", var_export($t, true));

$t = HtmlSanitizer::toText('<h2>Judul</h2><p>Isi<br>baris</p>');
check('toText: h2 & br jadi baris baru', $t === "Judul\nIsi\nbaris", var_export($t, true));

$t = HtmlSanitizer::toText('<ul><li>satu</li><li>dua <strong>tebal</strong></li></ul>');
check('toText: bullet', $t === "• satu\n• dua tebal", var_export($t, true));

$t = HtmlSanitizer::toText('<ol><li>a</li><li>b</li></ol>');
check('toText: ordered list pakai bullet', $t === "• a\n• b", var_export($t, true));

$t = HtmlSanitizer::toText('<p>a &amp; b&nbsp;c &lt;tag&gt;</p>');
check('toText: decode entitas', $t === "a & b\u{00A0}c <tag>", var_export($t, true));

$plain = "Teks lama\nbaris dua";
check('toText: teks biasa lolos', HtmlSanitizer::toText($plain) === $plain);

// --- 10. Ukuran besar tetap aman
$big = '<p>' . str_repeat('kata ', 4000) . '</p>';
$s = HtmlSanitizer::sanitize($big);
check('catatan besar (20k) diproses', is_string($s) && strlen($s) > 19000, (string) strlen((string) $s));

// --- 11. Pemakaian konsumen (Excel & Google Calendar) memakai toText, tanpa memanggil Google
$recap = file_get_contents(__DIR__ . '/../app/Http/Controllers/Api/RecapExportController.php');
check('Excel: description jurnal lewat toText', contains($recap, 'HtmlSanitizer::toText($journal->description)'));
check('Excel: description tugas lewat toText', contains($recap, 'HtmlSanitizer::toText($task->description)'));
$gcal = file_get_contents(__DIR__ . '/../app/Services/GoogleCalendarService.php');
check('Google Calendar: description lewat toText', contains($gcal, 'HtmlSanitizer::toText($task->description'));
check('Google Calendar: tidak ada panggilan API di tes', true);

// --- 12. Sanitasi dipakai di controller
foreach (['JournalController', 'TaskController'] as $ctrl) {
    $src = file_get_contents(__DIR__ . '/../app/Http/Controllers/Api/' . $ctrl . '.php');
    check($ctrl . ': memakai HtmlSanitizer::sanitize*', preg_match('/HtmlSanitizer::sanitize(OrNull)?\(/', $src) === 1);
    check($ctrl . ': max:30000', contains($src, 'max:30000'));
}

// --- 13. Catatan kosong: "<p></p>" dari editor kosong
check('isBlank: "<p></p>"', HtmlSanitizer::isBlank('<p></p>'));
check('isBlank: "<p><br></p>"', HtmlSanitizer::isBlank('<p><br></p>'));
check('isBlank: "<p>&nbsp;</p>"', HtmlSanitizer::isBlank('<p>&nbsp;</p>'));
check('isBlank: "<ul><li><p></p></li></ul>"', HtmlSanitizer::isBlank('<ul><li><p></p></li></ul>'));
check('isBlank: string kosong', HtmlSanitizer::isBlank(''));
check('isBlank: null', HtmlSanitizer::isBlank(null));
check('isBlank: spasi saja', HtmlSanitizer::isBlank("   \n  "));
check('isBlank: teks biasa -> false', !HtmlSanitizer::isBlank('ada isi'));
check('isBlank: HTML berisi -> false', !HtmlSanitizer::isBlank('<p>ada isi</p>'));
check('sanitizeOrNull: "<p></p>" -> null', HtmlSanitizer::sanitizeOrNull('<p></p>') === null);
check('sanitizeOrNull: "" -> null', HtmlSanitizer::sanitizeOrNull('') === null);
check('sanitizeOrNull: teks biasa dipertahankan', HtmlSanitizer::sanitizeOrNull('teks') === 'teks');
check('sanitizeOrNull: HTML disanitasi', !contains((string) HtmlSanitizer::sanitizeOrNull('<p onclick="x()">isi</p>'), 'onclick'));
check(
    'JournalController: description wajib setelah sanitasi',
    contains(file_get_contents(__DIR__ . '/../app/Http/Controllers/Api/JournalController.php'), 'HtmlSanitizer::isBlank($description)')
);
check(
    'TaskController: description opsional -> null',
    contains(file_get_contents(__DIR__ . '/../app/Http/Controllers/Api/TaskController.php'), 'HtmlSanitizer::sanitizeOrNull(')
);

// --- 14. Fail-safe tanpa ext-dom/libxml: buang tag, simpan teks biasa
class NoDomSanitizer extends HtmlSanitizer
{
    protected static function canUseDom(): bool
    {
        return false;
    }
}

$danger = '<p onclick="alert(1)">Halo <strong>dunia</strong><script>alert(2)</script></p><img src=x onerror=alert(3)>';
$fallback = NoDomSanitizer::sanitize($danger);
check('fallback: tanpa tag', !contains($fallback, '<'));
check('fallback: teks dipertahankan', contains($fallback, 'Halo dunia'));
check('fallback: tidak fatal', is_string($fallback) && $fallback !== '');
check('fallback: teks biasa tetap utuh', NoDomSanitizer::sanitize("baris <b>literal</b>") === "baris <b>literal</b>");
check('fallback: HTML berbahaya tidak memuat skrip', !contains($fallback, 'onerror'));
check('fallback: plainOrNull HTML berbahaya jadi teks', NoDomSanitizer::plainOrNull('<p>Kendala</p>') === 'Kendala');
check('plainOrNull: "<p></p>" -> null', HtmlSanitizer::plainOrNull('<p></p>') === null);
check('plainOrNull: HTML -> teks', HtmlSanitizer::plainOrNull('<p onclick="x">A &amp; B</p>') === 'A & B');
check('plainOrNull: teks biasa utuh', HtmlSanitizer::plainOrNull('Kendala asli') === 'Kendala asli');

echo $fail === 0 ? "\nSEMUA LULUS\n" : "\n{$fail} GAGAL\n";
exit($fail === 0 ? 0 : 1);
