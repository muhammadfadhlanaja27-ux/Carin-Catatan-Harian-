<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Tag;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class TagController extends Controller
{
    public function index(): JsonResponse
    {
        $tags = Tag::withCount('journals')->orderBy('name', 'asc')->get();

        return response()->json([
            'success' => true,
            'message' => 'Daftar tag berhasil dimuat',
            'data' => $tags,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:50|unique:tags,name',
        ], [
            'name.required' => 'Nama tag wajib diisi.',
            'name.max' => 'Nama tag maksimal 50 karakter.',
            'name.unique' => 'Nama tag tersebut sudah terdaftar.',
        ]);

        $name = trim($validated['name']);
        $slug = Str::slug($name);

        $tag = Tag::create([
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
        $tag = Tag::findOrFail($id);

        $validated = $request->validate([
            'name' => [
                'required',
                'string',
                'max:50',
                Rule::unique('tags', 'name')->ignore($tag->id),
            ],
        ], [
            'name.required' => 'Nama tag wajib diisi.',
            'name.max' => 'Nama tag maksimal 50 karakter.',
            'name.unique' => 'Nama tag tersebut sudah terdaftar.',
        ]);

        $name = trim($validated['name']);
        $slug = Str::slug($name);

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

    public function destroy(int $id): JsonResponse
    {
        $tag = Tag::findOrFail($id);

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
