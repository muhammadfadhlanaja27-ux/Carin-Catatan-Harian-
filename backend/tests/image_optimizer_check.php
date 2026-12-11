<?php

/**
 * Self-check ImageOptimizer — jalankan: php tests/image_optimizer_check.php
 * Exit0 = semua lulus.
 */
require __DIR__ . '/../app/Services/ImageOptimizer.php';

use App\Services\ImageOptimizer as O;

$tmp = sys_get_temp_dir() . '/io_check_' . getmypid();
@mkdir($tmp);
$fails = 0;

function check(bool $cond, string $msg): void
{
    global $fails;
    if ($cond) {
        echo "OK:   $msg\n";
    } else {
        $fails++;
        echo "FAIL: $msg\n";
    }
}

// 1. JPEG besar3000x2000 -> utama1280px + thumb400px, lebih kecil
$big = imagecreatetruecolor(3000, 2000);
imagefilledrectangle($big, 0, 0, 2999, 1999, imagecolorallocate($big, 10, 120, 200));
imagefilledellipse($big, 1500, 1000, 800, 800, imagecolorallocate($big, 240, 200, 40));
imagejpeg($big, "$tmp/big.jpg", 95);
imagedestroy($big);
$srcSize = filesize("$tmp/big.jpg");

check(O::process("$tmp/big.jpg", "$tmp/out.jpg", "$tmp/out-thumb.jpg"), 'process jpeg besar');
$mi = getimagesize("$tmp/out.jpg");
check($mi[0] === 1280 && $mi[1] === 853, "utama1280x853 (dapat {$mi[0]}x{$mi[1]})");
$ti = getimagesize("$tmp/out-thumb.jpg");
check($ti[0] === 400 && $ti[1] === 267, "thumb400x267 (dapat {$ti[0]}x{$ti[1]})");
check(filesize("$tmp/out.jpg") < $srcSize, "utama lebih kecil: $srcSize -> " . filesize("$tmp/out.jpg") . ' byte');
check(filesize("$tmp/out-thumb.jpg") < filesize("$tmp/out.jpg"), 'thumb lebih kecil dari utama');

// 2. PNG transparan -> tetap PNG, alpha terjaga
$png = imagecreatetruecolor(1000, 500);
imagealphablending($png, false);
imagesavealpha($png, true);
imagefilledrectangle($png, 0, 0, 999, 499, imagecolorallocatealpha($png, 0, 0, 0, 127));
imagefilledellipse($png, 500, 250, 300, 300, imagecolorallocate($png, 255, 0, 0));
imagepng($png, "$tmp/a.png");
imagedestroy($png);

check(O::process("$tmp/a.png", "$tmp/o.png", "$tmp/o-thumb.png"), 'process png transparan');
$p = getimagesize("$tmp/o.png");
check($p[2] === IMAGETYPE_PNG, 'output tetap PNG');
$chk = imagecreatefrompng("$tmp/o.png");
$px = imagecolorat($chk, 2, 2);
$alpha = ($px >> 24) & 0x7F;
check($alpha >= 100, "alpha sudut terjaga (dapat $alpha, max127)");
imagedestroy($chk);
$pt = getimagesize("$tmp/o-thumb.png");
check($pt[0] === 400 && $pt[2] === IMAGETYPE_PNG, "thumb png400px (dapat {$pt[0]})");

// 3. EXIF orientation6 (Rotate90 CW): landscape tag -> keluar portrait.
// Tag EXIF ditulis manual (convert/exiftool tidak menulis Orientation).
$ex = imagecreatetruecolor(400, 200);
imagefilledrectangle($ex, 0, 0, 399, 199, imagecolorallocate($ex, 0, 160, 90));
imagejpeg($ex, "$tmp/ex.jpg", 90);
imagedestroy($ex);
if (function_exists('exif_read_data')) {
    $raw = file_get_contents("$tmp/ex.jpg");
    $tiff = "II" . pack('v', 0x2A) . pack('V', 8)
        . pack('v', 1)
        . pack('vvVV', 0x0112, 3, 1, 6)
        . pack('V', 0);
    $app1 = "\xFF\xE1" . pack('n', strlen($tiff) + 8) . "Exif\x00\x00" . $tiff;
    file_put_contents("$tmp/ex_o.jpg", substr($raw, 0, 2) . $app1 . substr($raw, 2));

    $e = @exif_read_data("$tmp/ex_o.jpg");
    check((int) ($e['Orientation'] ?? 0) === 6, 'EXIF terpasang (orientation6)');
    check(O::process("$tmp/ex_o.jpg", "$tmp/ex_out.jpg", "$tmp/ex_out-thumb.jpg"), 'process jpeg ber-EXIF');
    $eo = getimagesize("$tmp/ex_out.jpg");
    check($eo[0] === 200 && $eo[1] === 400, "orientasi diterapkan: keluar200x400 (dapat {$eo[0]}x{$eo[1]})");
    $e2 = @exif_read_data("$tmp/ex_out.jpg");
    check(($e2['Orientation'] ?? 1) == 1, 'EXIF orientation dilepas setelah re-encode (tidak dobel-putar)');
} else {
    echo "SKIP: EXIF test (ext exif tidak tersedia)\n";
}

// 4. File rusak / bukan gambar -> false (store() akan fallback ke file asli)
file_put_contents("$tmp/bad.jpg", 'bukan gambar sama sekali');
check(O::process("$tmp/bad.jpg", "$tmp/x.jpg", "$tmp/x-thumb.jpg") === false, 'file rusak -> false (fallback)');
check(O::process("$tmp/big.jpg", "$tmp/unk.gif", "$tmp/unk-thumb.gif") === false, 'ekstensi tak didukung -> false');

// 5. Konvensi nama thumbnail
check(O::thumbPath('attachments/abc.jpg') === 'attachments/abc-thumb.jpg', 'thumbPath jpg');
check(O::thumbPath('attachments/abc.png') === 'attachments/abc-thumb.png', 'thumbPath png');
check(O::thumbPath('attachments/abc.webp') === 'attachments/abc-thumb.webp', 'thumbPath webp');

// 6. WebP input (kalau GD lokal dukung)
if (function_exists('imagecreatetruecolor') && function_exists('imagewebp')) {
    $w = imagecreatetruecolor(1500, 1000);
    imagefilledrectangle($w, 0, 0, 1499, 999, imagecolorallocate($w, 90, 40, 200));
    imagewebp($w, "$tmp/in.webp", 90);
    imagedestroy($w);
    if (function_exists('imagecreatefromwebp')) {
        check(O::process("$tmp/in.webp", "$tmp/out.webp", "$tmp/out-thumb.webp"), 'process webp');
        $wi = getimagesize("$tmp/out.webp");
        check($wi[0] === 1280 && $wi[2] === IMAGETYPE_WEBP, "webp utama1280 (dapat {$wi[0]})");
    } else {
        echo "SKIP: GD lokal tanpa decode webp\n";
    }
}

echo $fails === 0 ? "\nSEMUA LULUS\n" : "\n$fails GAGAL\n";
exit($fails === 0 ? 0 : 1);
