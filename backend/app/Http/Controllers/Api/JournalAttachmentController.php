<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\JournalAttachment;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class JournalAttachmentController extends Controller
{
    public function file(Request $request, int $id): BinaryFileResponse
    {
        $attachment = JournalAttachment::whereHas('journal', function ($query) use ($request) {
            $query->where('user_id', $request->user()->id);
        })->with('journal.task')->findOrFail($id);

        $path = (string) $attachment->file_path;

        if (
            $path === ''
            || str_starts_with($path, '/')
            || str_contains($path, '..')
            || str_contains($path, '://')
        ) {
            abort(404);
        }

        $disk = Storage::disk('public');

        if (!$disk->exists($path)) {
            abort(404);
        }

        $journal = $attachment->journal;
        $title = $journal?->task?->title ?: $journal?->title ?: 'dokumentasi';
        $date = $journal?->activity_date
            ? Carbon::parse($journal->activity_date)->format('Y-m-d')
            : 'tanpa-tanggal';
        $extension = pathinfo($path, PATHINFO_EXTENSION) ?: 'jpg';
        $name = 'bukti-' . (Str::slug($title) ?: 'tugas') . '-' . $date . '-' . $attachment->id . '.' . $extension;
        $headers = ['Cache-Control' => 'private, no-store'];

        if ($request->boolean('download')) {
            return response()->download($disk->path($path), $name, $headers);
        }

        return response()->file($disk->path($path), $headers);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $attachment = JournalAttachment::whereHas('journal', function ($query) use ($request) {
            $query->where('user_id', $request->user()->id);
        })->findOrFail($id);

        if ($attachment->file_path && Storage::disk('public')->exists($attachment->file_path)) {
            Storage::disk('public')->delete($attachment->file_path);
        }

        $attachment->delete();

        return response()->json([
            'success' => true,
            'message' => 'Lampiran dokumentasi berhasil dihapus',
            'data' => null,
        ]);
    }
}
