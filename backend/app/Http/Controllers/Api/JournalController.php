<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Journal;
use App\Models\JournalAttachment;
use App\Models\Tag;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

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

        $query = Journal::with([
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
            $query->whereHas('tags', function ($q) use ($tagParam) {
                $q->where('slug', $tagParam)
                  ->orWhere('name', $tagParam);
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

    public function show(int $id): JsonResponse
    {
        $journal = Journal::with([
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
            'description' => 'required|string',
            'task_id' => 'nullable|exists:tasks,id',
            'issue' => 'nullable|string',
            'solution' => 'nullable|string',
            'tags' => 'nullable|array',
            'tags.*' => 'nullable',
            'attachments' => 'nullable|array',
            'attachments.*' => 'nullable|file|mimes:jpeg,jpg,png,webp|max:20480',
            'captions' => 'nullable|array',
            'captions.*' => 'nullable|string|max:255',
        ]);

        $journal = Journal::create([
            'activity_date' => $validated['activity_date'],
            'title' => $validated['title'],
            'description' => $validated['description'],
            'task_id' => $validated['task_id'] ?? null,
            'issue' => $validated['issue'] ?? null,
            'solution' => $validated['solution'] ?? null,
        ]);

        // Sync tags
        if (!empty($validated['tags'])) {
            $tagIds = $this->resolveTagIds($validated['tags']);
            $journal->tags()->sync($tagIds);
        }

        // Upload attachments
        if ($request->hasFile('attachments')) {
            $captions = $request->input('captions', []);
            foreach ($request->file('attachments') as $index => $file) {
                if ($file && $file->isValid()) {
                    $path = $file->store('attachments', 'public');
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
        $journal = Journal::findOrFail($id);

        $validated = $request->validate([
            'activity_date' => 'sometimes|required|date',
            'title' => 'sometimes|required|string|max:200',
            'description' => 'sometimes|required|string',
            'task_id' => 'nullable|exists:tasks,id',
            'issue' => 'nullable|string',
            'solution' => 'nullable|string',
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
        if (array_key_exists('description', $validated)) $updateData['description'] = $validated['description'];
        if (array_key_exists('task_id', $validated)) $updateData['task_id'] = $validated['task_id'];
        if (array_key_exists('issue', $validated)) $updateData['issue'] = $validated['issue'];
        if (array_key_exists('solution', $validated)) $updateData['solution'] = $validated['solution'];

        $journal->update($updateData);

        // Sync tags if provided in request
        if ($request->has('tags')) {
            $tagIds = $this->resolveTagIds($request->input('tags', []));
            $journal->tags()->sync($tagIds);
        }

        // Upload any newly added attachments
        if ($request->hasFile('attachments')) {
            $captions = $request->input('captions', []);
            foreach ($request->file('attachments') as $index => $file) {
                if ($file && $file->isValid()) {
                    $path = $file->store('attachments', 'public');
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

    public function destroy(int $id): JsonResponse
    {
        $journal = Journal::with('attachments')->findOrFail($id);

        foreach ($journal->attachments as $attachment) {
            if ($attachment->file_path && Storage::disk('public')->exists($attachment->file_path)) {
                Storage::disk('public')->delete($attachment->file_path);
            }
        }

        $journal->delete();

        return response()->json([
            'success' => true,
            'message' => 'Jurnal harian berhasil dihapus',
            'data' => null,
        ]);
    }

    private function resolveTagIds(array $tags): array
    {
        $tagIds = [];
        foreach ($tags as $item) {
            if (is_numeric($item)) {
                $tagIds[] = (int) $item;
            } elseif (is_string($item) && trim($item) !== '') {
                $name = trim($item);
                $tag = Tag::firstOrCreate(
                    ['slug' => Str::slug($name)],
                    ['name' => $name]
                );
                $tagIds[] = $tag->id;
            }
        }

        return array_unique($tagIds);
    }
}
