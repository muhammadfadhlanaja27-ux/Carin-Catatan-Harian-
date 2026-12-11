<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\ImageOptimizer;
use App\Support\HtmlSanitizer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class JournalController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'search' => 'nullable|string',
            'tag' => 'nullable|string',
            'from' => 'nullable|date',
            'to' => 'nullable|date',
            'page' => 'nullable|integer|min:1',
            'per_page' => 'nullable|integer|min:1|max:100',
        ], [
            'per_page.min' => 'Ukuran halaman minimal 1.',
            'per_page.max' => 'Ukuran halaman maksimal 100.',
            'page.min' => 'Nomor halaman minimal 1.',
        ]);

        $user = $request->user();

        $query = $user->journals()->with([
            'task:id,title,status,priority,deadline_date',
            'tags:id,name,slug',
            'attachments:id,journal_id,file_path,caption',
        ]);

        if (!empty($validated['search'])) {
            $keyword = '%' . $validated['search'] . '%';
            $query->where(function ($q) use ($keyword) {
                $q->where('title', 'like', $keyword)
                  ->orWhere('description', 'like', $keyword)
                  ->orWhere('issue', 'like', $keyword)
                  ->orWhere('solution', 'like', $keyword);
            });
        }

        if (!empty($validated['tag']) && $validated['tag'] !== 'all') {
            $tagParam = $validated['tag'];
            $query->whereHas('tags', function ($q) use ($tagParam, $user) {
                $q->where('user_id', $user->id)
                  ->where(function ($tagQuery) use ($tagParam) {
                      $tagQuery->where('slug', $tagParam)
                          ->orWhere('name', $tagParam);
                  });
            });
        }

        if (!empty($validated['from'])) {
            $query->whereDate('activity_date', '>=', $validated['from']);
        }

        if (!empty($validated['to'])) {
            $query->whereDate('activity_date', '<=', $validated['to']);
        }

        $perPage = (int) ($validated['per_page'] ?? 10);

        $paginator = $query->orderBy('activity_date', 'desc')
            ->orderBy('id', 'desc')
            ->paginate($perPage);

        return response()->json([
            'success' => true,
            'message' => 'Daftar riwayat jurnal berhasil dimuat',
            'data' => $paginator->items(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'last_page' => $paginator->lastPage(),
                'from' => $paginator->firstItem(),
                'to' => $paginator->lastItem(),
            ],
        ]);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $journal = $request->user()->journals()->with([
            'task:id,title,status,priority,deadline_date',
            'tags:id,name,slug',
            'attachments:id,journal_id,file_path,caption',
        ])->findOrFail($id);

        return response()->json([
            'success' => true,
            'message' => 'Detail jurnal berhasil dimuat',
            'data' => $journal,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'activity_date' => 'required|date',
            'title' => 'required|string|max:200',
            'description' => 'required|string|max:30000',
            'task_id' => ['nullable', Rule::exists('tasks', 'id')->where('user_id', $request->user()->id)],
            'issue' => 'nullable|string|max:30000',
            'solution' => 'nullable|string|max:30000',
            'tags' => 'nullable|array',
            'tags.*' => 'nullable',
            'attachments' => 'nullable|array',
            'attachments.*' => 'nullable|file|mimes:jpeg,jpg,png,webp|max:20480',
            'captions' => 'nullable|array',
            'captions.*' => 'nullable|string|max:255',
        ]);

        $user = $request->user();

        // Validasi setelah sanitasi: "<p></p>" dari editor kosong ditolak.
        $description = HtmlSanitizer::sanitize($validated['description']);
        if (HtmlSanitizer::isBlank($description)) {
            throw ValidationException::withMessages(['description' => 'Catatan tidak boleh kosong.']);
        }

        $journal = $user->journals()->create([
            'activity_date' => $validated['activity_date'],
            'title' => $validated['title'],
            'description' => $description,
            'task_id' => $validated['task_id'] ?? null,
            'issue' => HtmlSanitizer::sanitizeOrNull($validated['issue'] ?? null),
            'solution' => HtmlSanitizer::sanitizeOrNull($validated['solution'] ?? null),
        ]);

        // Sync tags
        if (!empty($validated['tags'])) {
            $tagIds = $this->resolveTagIds($user, $validated['tags']);
            $journal->tags()->sync($tagIds);
        }

        // Upload attachments
        if ($request->hasFile('attachments')) {
            $captions = $request->input('captions', []);
            foreach ($request->file('attachments') as $index => $file) {
                if ($file && $file->isValid()) {
                    $path = ImageOptimizer::store($file);
                    $caption = $captions[$index] ?? null;
                    $journal->attachments()->create([
                        'file_path' => $path,
                        'caption' => $caption,
                    ]);
                }
            }
        }

        $journal->load([
            'task:id,title,status,priority,deadline_date',
            'tags:id,name,slug',
            'attachments:id,journal_id,file_path,caption',
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Jurnal harian berhasil dicatat',
            'data' => $journal,
        ], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $user = $request->user();
        $journal = $user->journals()->findOrFail($id);

        $validated = $request->validate([
            'activity_date' => 'sometimes|required|date',
            'title' => 'sometimes|required|string|max:200',
            'description' => 'sometimes|required|string|max:30000',
            'task_id' => ['nullable', Rule::exists('tasks', 'id')->where('user_id', $request->user()->id)],
            'issue' => 'nullable|string|max:30000',
            'solution' => 'nullable|string|max:30000',
            'tags' => 'nullable|array',
            'tags.*' => 'nullable',
            'attachments' => 'nullable|array',
            'attachments.*' => 'nullable|file|mimes:jpeg,jpg,png,webp|max:20480',
            'captions' => 'nullable|array',
            'captions.*' => 'nullable|string|max:255',
        ]);

        $updateData = [];
        if (array_key_exists('activity_date', $validated)) $updateData['activity_date'] = $validated['activity_date'];
        if (array_key_exists('title', $validated)) $updateData['title'] = $validated['title'];
        if (array_key_exists('description', $validated)) {
            $updateData['description'] = HtmlSanitizer::sanitize($validated['description']);
            if (HtmlSanitizer::isBlank($updateData['description'])) {
                throw ValidationException::withMessages(['description' => 'Catatan tidak boleh kosong.']);
            }
        }
        if (array_key_exists('task_id', $validated)) $updateData['task_id'] = $validated['task_id'];
        if (array_key_exists('issue', $validated)) $updateData['issue'] = HtmlSanitizer::sanitizeOrNull($validated['issue']);
        if (array_key_exists('solution', $validated)) $updateData['solution'] = HtmlSanitizer::sanitizeOrNull($validated['solution']);

        $journal->update($updateData);

        // Sync tags if provided in request
        if ($request->has('tags')) {
            $tagIds = $this->resolveTagIds($user, $request->input('tags', []));
            $journal->tags()->sync($tagIds);
        }

        // Upload any newly added attachments
        if ($request->hasFile('attachments')) {
            $captions = $request->input('captions', []);
            foreach ($request->file('attachments') as $index => $file) {
                if ($file && $file->isValid()) {
                    $path = ImageOptimizer::store($file);
                    $caption = $captions[$index] ?? null;
                    $journal->attachments()->create([
                        'file_path' => $path,
                        'caption' => $caption,
                    ]);
                }
            }
        }

        $journal->load([
            'task:id,title,status,priority,deadline_date',
            'tags:id,name,slug',
            'attachments:id,journal_id,file_path,caption',
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Jurnal harian berhasil diperbarui',
            'data' => $journal,
        ]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $journal = $request->user()->journals()->with('attachments')->findOrFail($id);

        foreach ($journal->attachments as $attachment) {
            ImageOptimizer::delete((string) $attachment->file_path);
        }

        $journal->delete();

        return response()->json([
            'success' => true,
            'message' => 'Jurnal harian berhasil dihapus',
            'data' => null,
        ]);
    }

    private function resolveTagIds(User $user, array $tags): array
    {
        $tagIds = [];
        foreach ($tags as $item) {
            if (is_numeric($item)) {
                $tag = $user->tags()->find((int) $item);
                if ($tag) {
                    $tagIds[] = $tag->id;
                }
            } elseif (is_string($item) && trim($item) !== '') {
                $name = trim($item);
                $tag = $user->tags()->firstOrCreate(
                    ['slug' => Str::slug($name)],
                    ['name' => $name]
                );
                $tagIds[] = $tag->id;
            }
        }

        return array_unique($tagIds);
    }
}
