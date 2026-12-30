<?php

namespace App\Support;

/**
 * Sanitasi HTML catatan (jurnal/tugas) tanpa paket tambahan.
 *
 * Aturan deteksi: string dianggap HTML HANYA jika diawali tag blok
 * yang diizinkan (<p>, <h2>, <h3>, <ul>, <ol>). Selain itu diperlakukan
 * sebagai teks biasa dan dikembalikan apa adanya (klien lama/PWA cache
 * masih mengirim teks biasa).
 */
class HtmlSanitizer
{
    private const ALLOWED_TAGS = ['p', 'br', 'strong', 'em', 'u', 's', 'h2', 'h3', 'ul', 'ol', 'li', 'a'];

    /** Tag yang dibuang total (beserta isinya). */
    private const DROP_TAGS = ['script', 'style', 'iframe', 'object', 'embed', 'svg', 'math', 'template', 'img', 'form', 'input', 'button', 'link', 'meta', 'base'];

    private const HTML_PATTERN = '/^\s*<(p|h2|h3|ul|ol)(\s[^>]*)?>/i';

    public static function isHtml(?string $value): bool
    {
        return is_string($value) && preg_match(self::HTML_PATTERN, $value) === 1;
    }

    /** Sanitasi HTML; teks biasa lolos tanpa diubah. */
    public static function sanitize(?string $value): ?string
    {
        if (!is_string($value) || $value === '' || !static::isHtml($value)) {
            return $value;
        }

        // Fail-safe: tanpa ext-dom/libxml jangan fatal, simpan sebagai teks.
        if (!static::canUseDom()) {
            return self::toText($value);
        }

        try {
            return static::sanitizeWithDom($value);
        } catch (\Throwable $e) {
            return self::toText($value);
        }
    }

    /** ext-dom + libxml tersedia? */
    protected static function canUseDom(): bool
    {
        return class_exists(\DOMDocument::class) && extension_loaded('libxml');
    }

    private static function sanitizeWithDom(string $value): string
    {
        $dom = new \DOMDocument('1.0', 'UTF-8');
        $previous = libxml_use_internal_errors(true);
        // LIBXML_NONET: tidak ada pemuatan resource jaringan/DTO.
        // Tanpa LIBXML_NOENT: entitas eksternal tidak di-expand.
        $loaded = $dom->loadHTML(
            '<?xml encoding="UTF-8"><div id="carin-root">' . $value . '</div>',
            LIBXML_NONET | LIBXML_HTML_NOIMPLIED | LIBXML_HTML_NODEFDTD
        );
        libxml_clear_errors();
        libxml_use_internal_errors($previous);

        if (!$loaded) {
            return self::toText($value);
        }

        $root = $dom->getElementById('carin-root');
        if (!$root) {
            return self::toText($value);
        }

        self::cleanChildren($root);

        $html = '';
        foreach ($root->childNodes as $child) {
            $html .= $dom->saveHTML($child);
        }

        $html = trim($html);

        return $html === '' ? self::toText($value) : $html;
    }

    /**
     * Sanitasi untuk field opsional: hasil kosong -> null.
     * Dipakai agar editor yang menyisakan "<p></p>" tidak tersimpan
     * sebagai catatan kosong.
     */
    public static function sanitizeOrNull(?string $value): ?string
    {
        return self::isBlank($value) ? null : self::sanitize($value);
    }

    /**
     * Field yang disimpan & ditampilkan sebagai teks polos (kendala/solusi):
     * HTML diratakan jadi teks, kosong -> null.
     */
    public static function plainOrNull(?string $value): ?string
    {
        if ($value === null || $value === '') {
            return null;
        }
        $text = self::toText(self::sanitize($value));

        return $text === '' ? null : $text;
    }

    /** True bila tidak ada teks berarti (termasuk "<p></p>", "<p><br></p>"). */
    public static function isBlank(?string $value): bool
    {
        $text = str_replace("\u{00A0}", ' ', self::toText($value));
        // Poin kosong dari daftar berpoin ("•") bukan isi catatan.
        $text = preg_replace('/^[ \t]*•[ \t]*$/mu', '', $text) ?? $text;

        return trim($text) === '';
    }

    /** HTML jadi teks polos (Excel, Google Calendar, pratinjau kartu). */
    public static function toText(?string $value): string
    {
        if (!is_string($value) || $value === '') {
            return '';
        }
        if (!self::isHtml($value)) {
            return $value;
        }

        $text = preg_replace('/<li[^>]*>/i', "• ", $value);
        $text = preg_replace('/<br\s*\/?>/i', "\n", $text);
        $text = preg_replace('/<\/(p|h2|h3|li|ul|ol)>/i', "\n", $text);
        // Fallback fail-safe: buang tag berbahaya BESERTA isinya (script/style/dll).
        // ponytail: regex tidak menangani tag berpasangan bersarang; cukup karena output = teks polos.
        $text = preg_replace('#<(' . implode('|', self::DROP_TAGS) . ')\b[^>]*>.*?</\1\s*>#is', '', $text) ?? $text;
        $text = strip_tags($text);
        $text = html_entity_decode($text, ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $text = preg_replace("/[ \t]+\n/", "\n", $text);
        $text = preg_replace("/\n{3,}/", "\n\n", $text);

        return trim($text);
    }

    private static function isSafeHref(?string $href): bool
    {
        if (!is_string($href) || $href === '') {
            return false;
        }
        // Tolak karakter kontrol/spasi di dalam skema (mis. "java\nscript:").
        if (preg_match('/[\x00-\x20]/', $href)) {
            return false;
        }

        return preg_match('#^(https?://|mailto:)#i', $href) === 1;
    }

    private static function cleanChildren(\DOMNode $node): void
    {
        foreach (iterator_to_array($node->childNodes) as $child) {
            if ($child instanceof \DOMComment) {
                $node->removeChild($child);
                continue;
            }
            if (!$child instanceof \DOMElement) {
                continue;
            }

            $tag = strtolower($child->tagName);

            if (in_array($tag, self::DROP_TAGS, true)) {
                $node->removeChild($child);
                continue;
            }

            if (!in_array($tag, self::ALLOWED_TAGS, true)) {
                // Tag tak dikenal: buang bungkusnya, pertahankan isi.
                self::cleanChildren($child);
                foreach (iterator_to_array($child->childNodes) as $grandChild) {
                    $node->insertBefore($grandChild, $child);
                }
                $node->removeChild($child);
                continue;
            }

            $href = null;
            if ($tag === 'a') {
                $href = trim($child->getAttribute('href'));
            }

            // Buang SEMUA atribut (termasuk on*, style, class, id).
            foreach (iterator_to_array($child->attributes) as $attribute) {
                $child->removeAttribute($attribute->name);
            }

            if ($tag === 'a') {
                if (!self::isSafeHref($href)) {
                    // Link tidak aman: lepaskan bungkusnya, teks tetap.
                    self::cleanChildren($child);
                    foreach (iterator_to_array($child->childNodes) as $grandChild) {
                        $node->insertBefore($grandChild, $child);
                    }
                    $node->removeChild($child);
                    continue;
                }
                $child->setAttribute('href', $href);
                $child->setAttribute('rel', 'noopener noreferrer');
                $child->setAttribute('target', '_blank');
            }

            self::cleanChildren($child);
        }
    }
}
