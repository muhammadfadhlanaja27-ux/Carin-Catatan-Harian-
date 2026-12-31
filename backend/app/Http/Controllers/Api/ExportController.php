<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Subtask;
use App\Models\TaskActivity;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;
use ZipArchive;

class ExportController extends Controller
{
    public function export(Request $request): StreamedResponse
    {
        if (! class_exists(ZipArchive::class)) {
            throw new \RuntimeException('Ekspor gagal: ekstensi zip (ext-zip) tidak tersedia di server.');
        }

        $user = $request->user();
        $user->load(['journals.attachments', 'journals.tags', 'tasks', 'tags', 'notificationPreference']);

        $data = [
            'exported_at' => now('Asia/Jakarta')->toIso8601String(),
            'user' => $user->only(['id', 'name', 'email', 'created_at']),
            'journals' => $user->journals->values(),
            'tasks' => $user->tasks->values(),
            'subtasks' => Subtask::where('user_id', $user->id)->get(),
            'task_activities' => TaskActivity::where('user_id', $user->id)->get(),
            'tags' => $user->tags->values(),
            'notification_preferences' => $user->notificationPreference,
        ];

        $path = tempnam(sys_get_temp_dir(), 'carin-export-');
        $zip = new ZipArchive;
        if ($zip->open($path, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
            @unlink($path);
            throw new \RuntimeException('Ekspor gagal: tidak dapat membuat berkas ZIP sementara.');
        }

        $json = json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
        $zip->addFromString('data.json', $json === false ? '{}' : $json);

        // Lampiran ikut; file yang hilang dari disk dilewati tanpa menggagalkan ekspor.
        foreach ($user->journals->flatMap(fn ($journal) => $journal->attachments) as $attachment) {
            $relative = $attachment->file_path;
            if ($relative === null || ! Storage::disk('public')->exists($relative)) {
                continue;
            }
            $zip->addFile(
                Storage::disk('public')->path($relative),
                'lampiran/' . $attachment->id . '_' . basename($relative)
            );
        }

        $zip->close();

        $filename = 'carin-export-' . now('Asia/Jakarta')->toDateString() . '.zip';
        $size = filesize($path);

        return new StreamedResponse(function () use ($path) {
            readfile($path);
            @unlink($path);
        }, 200, [
            'Content-Type' => 'application/zip',
            'Content-Disposition' => 'attachment; filename="' . $filename . '"',
            'Content-Length' => (string) $size,
            'Cache-Control' => 'no-store',
        ]);
    }
}
