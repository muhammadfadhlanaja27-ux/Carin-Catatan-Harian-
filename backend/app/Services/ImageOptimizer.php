<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

/**
 * Kompres gambar upload memakai GD: file utama maks1280px (q78)
 * + thumbnail400px dengan nama {asli}-thumb.{ext} (konvensi, tanpa migrasi DB).
 * Semua kegagalan jatuh ke fallback menyimpan file asli — upload tidak pernah
 * gagal hanya karena proses gambar.
 */
class ImageOptimizer
{
    public const MAX_WIDTH = 1280;
    public const THUMB_WIDTH = 400;
    public const QUALITY = 78;

    /**
     * Proses file asli -> tulis versi kecil + thumbnail.
     * Return true kalau keduanya tertulis; false = gagal (pemanggil fallback).
     */
    public static function process(string $src, string $mainDst, string $thumbDst): bool
    {
        try {
            $img = self::load($src);
            if ($img === null) {
                return false;
            }

            $full = self::resize($img, self::MAX_WIDTH);
            $okMain = self::write($full, $mainDst);
            if ($full !== $img) {
                imagedestroy($full);
            }

            $thumb = self::resize($img, self::THUMB_WIDTH);
            $okThumb = self::write($thumb, $thumbDst);
            if ($thumb !== $img) {
                imagedestroy($thumb);
            }
            imagedestroy($img);

            return $okMain && $okThumb;
        } catch (\Throwable $e) {
            return false;
        }
    }

    /**
     * Simpan upload: versi terkompres + thumbnail; kalau gagal -> file asli.
     * Return path relatif di disk public (dipakai kolom file_path).
     */
    public static function store(UploadedFile $file, string $directory = 'attachments'): string
    {
        $name = $file->hashName(); // di-cache Laravel: nama sama untuk panggilan berikutnya
        $path = $directory . '/' . $name;
        $thumb = self::thumbPath($path);
        $disk = Storage::disk('public');

        $ok = self::process($file->getRealPath(), $disk->path($path), $disk->path($thumb));

        if (!$ok) {
            // Fallback: upload tetap sukses dengan file asli, tanpa thumbnail.
            if ($disk->exists($thumb)) {
                $disk->delete($thumb);
            }
            return $file->store($directory, 'public');
        }

        return $path;
    }

    /** Hapus file utama + thumbnail-nya (kalau ada). */
    public static function delete(string $path): void
    {
        if ($path === '') {
            return;
        }
        $disk = Storage::disk('public');
        foreach ([$path, self::thumbPath($path)] as $p) {
            if ($disk->exists($p)) {
                $disk->delete($p);
            }
        }
    }

    /** attachments/abc.jpg -> attachments/abc-thumb.jpg */
    public static function thumbPath(string $path): string
    {
        $ext = pathinfo($path, PATHINFO_EXTENSION);
        $base = $ext === '' ? $path : substr($path, 0, -(strlen($ext) + 1));

        return $base . '-thumb' . ($ext === '' ? '' : '.' . $ext);
    }

    private static function load(string $src): ?\GdImage
    {
        $info = @getimagesize($src);
        if ($info === false) {
            return null;
        }

        $img = match ($info[2]) {
            IMAGETYPE_JPEG => @imagecreatefromjpeg($src),
            IMAGETYPE_PNG => @imagecreatefrompng($src),
            IMAGETYPE_WEBP => function_exists('imagecreatefromwebp') ? @imagecreatefromwebp($src) : false,
            default => false,
        };
        if (!$img instanceof \GdImage) {
            return null;
        }

        // Foto HP: terapkan orientasi EXIF dulu, lalu EXIF dilepas saat re-encode.
        if ($info[2] === IMAGETYPE_JPEG && function_exists('exif_read_data')) {
            $exif = @exif_read_data($src);
            if (is_array($exif)) {
                $img = self::orient($img, (int) ($exif['Orientation'] ?? 1));
            }
        }

        return $img;
    }

    private static function orient(\GdImage $img, int $o): \GdImage
    {
        switch ($o) {
            case 2:
                imageflip($img, IMG_FLIP_HORIZONTAL);
                break;
            case 3:
                $r = imagerotate($img, 180, 0);
                if ($r instanceof \GdImage) {
                    $img = $r;
                }
                break;
            case 4:
                imageflip($img, IMG_FLIP_VERTICAL);
                break;
            case 5:
                imageflip($img, IMG_FLIP_HORIZONTAL);
                $r = imagerotate($img, 90, 0);
                if ($r instanceof \GdImage) {
                    $img = $r;
                }
                break;
            case 6:
                $r = imagerotate($img, -90, 0);
                if ($r instanceof \GdImage) {
                    $img = $r;
                }
                break;
            case 7:
                imageflip($img, IMG_FLIP_HORIZONTAL);
                $r = imagerotate($img, -90, 0);
                if ($r instanceof \GdImage) {
                    $img = $r;
                }
                break;
            case 8:
                $r = imagerotate($img, 90, 0);
                if ($r instanceof \GdImage) {
                    $img = $r;
                }
                break;
        }

        return $img;
    }

    private static function resize(\GdImage $src, int $maxWidth): \GdImage
    {
        $w = imagesx($src);
        $h = imagesy($src);
        if ($w <= $maxWidth) {
            return $src; // tidak perlu resize, cukup re-encode (kompresi)
        }

        $nh = max(1, (int) round($h * $maxWidth / $w));
        $dst = imagecreatetruecolor($maxWidth, $nh);

        // PNG/WebP transparan: jaga alpha, jangan jadi hitam/putih.
        imagealphablending($dst, false);
        imagesavealpha($dst, true);
        $transparent = imagecolorallocatealpha($dst, 255, 255, 255, 127);
        imagefilledrectangle($dst, 0, 0, $maxWidth, $nh, $transparent);

        imagecopyresampled($dst, $src, 0, 0, 0, 0, $maxWidth, $nh, $w, $h);

        return $dst;
    }

    private static function write(\GdImage $img, string $dst): bool
    {
        $dir = dirname($dst);
        if (!is_dir($dir) && !@mkdir($dir, 0755, true)) {
            return false;
        }

        $ext = strtolower(pathinfo($dst, PATHINFO_EXTENSION));

        // PNG/WebP: flag savealpha harus aktif saat menulis, kalau tidak
        // alpha dibuang (gambar transparan jadi hitam/putih).
        if ($ext === 'png' || $ext === 'webp') {
            imagesavealpha($img, true);
        }

        return match ($ext) {
            'jpg', 'jpeg' => @imagejpeg($img, $dst, self::QUALITY),
            'png' => @imagepng($img, $dst, 6),
            'webp' => function_exists('imagewebp') ? @imagewebp($img, $dst, self::QUALITY) : false,
            default => false,
        };
    }
}
