<?php

namespace Tests\Unit;

use App\Support\HtmlSanitizer;
use PHPUnit\Framework\TestCase;

/** Sanitizer tanpa ext-dom: tidak boleh fatal, HTML berbahaya bersih, paragraf tetap terpisah. */
class NoDomHtmlSanitizer extends HtmlSanitizer
{
    protected static function canUseDom(): bool
    {
        return false;
    }
}

class HtmlSanitizerFallbackTest extends TestCase
{
    private const INPUT = '<p>satu</p><script>alert(1)</script><p>dua <strong>tebal</strong></p>';

    public function test_fallback_strips_dangerous_html_and_keeps_paragraphs_separate(): void
    {
        $out = NoDomHtmlSanitizer::sanitize(self::INPUT);

        $this->assertIsString($out);
        $this->assertStringNotContainsString('<', $out);
        $this->assertStringNotContainsString('alert', $out);
        $this->assertStringContainsString("satu\ndua tebal", $out);
    }

    public function test_real_run_without_php_extensions_does_not_fatal(): void
    {
        $script = sprintf(
            'require %s; echo json_encode(App\Support\HtmlSanitizer::sanitize(%s));',
            var_export(__DIR__ . '/../../app/Support/HtmlSanitizer.php', true),
            var_export(self::INPUT, true)
        );

        // -n = tanpa ini/ekstensi: ext-dom (dan mbstring) benar-benar tidak ada.
        $cmd = escapeshellarg(PHP_BINARY) . ' -n -r ' . escapeshellarg($script) . ' 2>&1';
        exec($cmd, $lines, $code);
        $raw = implode("\n", $lines);

        $this->assertSame(0, $code, "PHP fatal/exit != 0: $raw");
        $this->assertStringNotContainsString('Fatal error', $raw);
        $this->assertStringNotContainsString('<', $raw);
        $this->assertStringNotContainsString('alert', $raw);
        $this->assertStringContainsString('satu\\ndua tebal', $raw);
    }
}
