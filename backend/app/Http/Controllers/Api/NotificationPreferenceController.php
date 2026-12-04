<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\NotificationPreference;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class NotificationPreferenceController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $preference = $this->preferenceFor($request->user());

        return response()->json([
            'success' => true,
            'message' => 'Preferensi notifikasi berhasil dimuat',
            'data' => $preference,
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'push_enabled' => ['sometimes', 'boolean'],
            'journal_reminder_enabled' => ['sometimes', 'boolean'],
            'journal_reminder_time' => ['sometimes', 'date_format:H:i'],
            'deadline_h1_enabled' => ['sometimes', 'boolean'],
            'deadline_h2_enabled' => ['sometimes', 'boolean'],
        ]);

        $preference = $this->preferenceFor($request->user());
        $preference->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'Preferensi notifikasi berhasil diperbarui',
            'data' => $preference->fresh(),
        ]);
    }

    private function preferenceFor($user): NotificationPreference
    {
        return $user->notificationPreference()->firstOrCreate([], [
            'push_enabled' => true,
            'journal_reminder_enabled' => true,
            'journal_reminder_time' => '17:00',
            'deadline_h1_enabled' => true,
            'deadline_h2_enabled' => true,
        ]);
    }
}
