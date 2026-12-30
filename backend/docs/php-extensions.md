# Ekstensi PHP yang dibutuhkan backend Carin

Dicek dari `composer.json` dependensi (Laravel 12, PhpSpreadsheet) dan pemakaian kode.

## Wajib (tanpa ini aplikasi/ekspor gagal)

| Ekstensi | Alasan |
|---|---|
| `ctype` | Laravel framework (validasi/jumlah). |
| `filter` | Laravel framework. |
| `hash` | Laravel framework (hash driver). |
| `mbstring` | Laravel framework. Catatan: kode aplikasi (`app/`) **tidak** memakai `mb_*` sama sekali — grep = 0 hasil; hanya dependensi yang butuh. |
| `openssl` | Laravel framework (enkripsi/session, HTTPS). |
| `session` | Laravel framework. |
| `tokenizer` | Laravel framework (kompilasi Blade/refleksi). |
| `json` | Selalu ada sejak PHP 8 (bundled). |
| `dom` | `HtmlSanitizer` (jalur sanitasi normal) + PhpSpreadsheet (ekspor Excel). Jika hilang, sanitizer fallback ke teks polos (tidak fatal), tapi **ekspor Excel tetap gagal**. |
| `libxml` | Basis `ext-dom`; hampir selalu ter-compile statis (`php -n` pun tetap `yes`). |
| `xml`, `xmlreader`, `xmlwriter`, `simplexml` | PhpSpreadsheet (baca/tulis XLSX). |
| `zip`, `zlib` | PhpSpreadsheet (XLSX = arsip zip). |
| `fileinfo` | PhpSpreadsheet + validasi unggahan. |
| `iconv` | PhpSpreadsheet. |
| `gd` | PhpSpreadsheet (gambar/thumbnail); `ImageOptimizer` memakai GD untuk thumbnail. |
| `pdo_sqlite` (dev) / `pdo_mysql` (produksi) | Database. |

## Fail-safe sanitizer

`HtmlSanitizer::sanitize()` memeriksa `class_exists(\DOMDocument::class)` + `extension_loaded('libxml')`.
Bila tidak tersedia (atau `new DOMDocument` melempar `Throwable`), input HTML dikonversi ke teks polos:
tag berbahaya (`script`, `style`, `iframe`, …) dibuang beserta isinya, paragraf tetap terpisah baris.
Tes: `tests/Unit/HtmlSanitizerFallbackTest.php` — termasuk eksekusi nyata `php -n` (tanpa ekstensi apa pun).

## Simulasi tanpa ext-dom

```bash
# seluruh ekstensi mati (dom, mbstring, dll.)
php -n -r 'require "app/Support/HtmlSanitizer.php"; echo App\Support\HtmlSanitizer::sanitize("<p>a</p><script>x</script><p>b</p>");'
```

`php -d disable_classes=DOMDocument` **tidak** dipakai: `disable_classes` hanya bisa diset dari php.ini,
dan di PHP 8.3 `class_exists('DOMDocument')` tetap `true` walau kelas dinonaktifkan.
