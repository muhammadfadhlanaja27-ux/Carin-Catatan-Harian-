<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class TagController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'page' => 'nullable|integer|min:1',
            'per_page' => 'nullable|integer|min:1|max:100',
            'all' => 'nullable|in:true,false,1,0',
        ], [
            'per_page.min' => 'Ukuran halaman minimal 1.',
            'per_page.max' => 'Ukuran halaman maksimal 100.',
            'page.min' => 'Nomor halaman minimal 1.',
        ]);

        $query = $request->user()->tags()->withCount('journals')->orderBy('name', 'asc');

        if ($request->boolean('all')) {
            return response()->json([
                'success' => true,
                'message' => 'Daftar tag berhasil dimuat',
                'data' => $query->get(),
            ]);
        }

        $perPage = (int) ($validated['per_page'] ?? 10);
        $paginator = $query->paginate($perPage);

        return response()->json([
            'success' => true,
            'message' => 'Daftar tag berhasil dimuat',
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

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => [
                'required',
                'string',
                'max:50',
                Rule::unique('tags', 'name')->where('user_id', $request->user()->id),
            ],
        ], [
            'name.required' => 'Nama tag wajib diisi.',
            'name.max' => 'Nama tag maksimal 50 karakter.',
            'name.unique' => 'Nama tag tersebut sudah terdaftar.',
        ]);

        $name = trim($validated['name']);
        $slug = Str::slug($name);

        $duplicateSlug = $request->user()->tags()->where('slug', $slug)->exists();
        if ($duplicateSlug) {
            return response()->json([
                'success' => false,
                'message' => 'Nama tag tersebut sudah terdaftar.',
            ], 422);
        }

        $tag = $request->user()->tags()->create([
            'name' => $name,
            'slug' => $slug,
        ]);

        $tag->loadCount('journals');

        return response()->json([
            'success' => true,
            'message' => 'Tag berhasil dibuat',
            'data' => $tag,
        ], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $tag = $request->user()->tags()->findOrFail($id);

        $validated = $request->validate([
            'name' => [
                'required',
                'string',
                'max:50',
                Rule::unique('tags', 'name')->where('user_id', $request->user()->id)->ignore($tag->id),
            ],
        ], [
            'name.required' => 'Nama tag wajib diisi.',
            'name.max' => 'Nama tag maksimal 50 karakter.',
            'name.unique' => 'Nama tag tersebut sudah terdaftar.',
        ]);

        $name = trim($validated['name']);
        $slug = Str::slug($name);

        $duplicateSlug = $request->user()->tags()
            ->where('slug', $slug)
            ->whereKeyNot($tag->id)
            ->exists();
        if ($duplicateSlug) {
            return response()->json([
                'success' => false,
                'message' => 'Nama tag tersebut sudah terdaftar.',
            ], 422);
        }

        $tag->update([
            'name' => $name,
            'slug' => $slug,
        ]);

        $tag->loadCount('journals');

        return response()->json([
            'success' => true,
            'message' => 'Tag berhasil diperbarui',
            'data' => $tag,
        ]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $tag = $request->user()->tags()->findOrFail($id);

        // Detach pivot journals without deleting journals
        $tag->journals()->detach();
        $tag->delete();

        return response()->json([
            'success' => true,
            'message' => 'Tag berhasil dihapus',
            'data' => null,
        ]);
    }
}
