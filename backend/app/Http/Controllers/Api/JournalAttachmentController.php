<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\JournalAttachment;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Storage;

class JournalAttachmentController extends Controller
{
    public function destroy(int $id): JsonResponse
    {
        $attachment = JournalAttachment::findOrFail($id);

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
