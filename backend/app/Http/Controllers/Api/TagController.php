<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Tag;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class TagController extends Controller
{
    public function index(): JsonResponse
    {
        $tags = Tag::orderBy('name', 'asc')->get();

        return response()->json([
            'success' => true,
            'message' => 'Daftar tag berhasil dimuat',
            'data' => $tags,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:50',
        ]);

        $name = trim($validated['name']);
        $slug = Str::slug($name);

        $tag = Tag::firstOrCreate(
            ['slug' => $slug],
            ['name' => $name]
        );

        return response()->json([
            'success' => true,
            'message' => 'Tag berhasil dibuat',
            'data' => $tag,
        ], 201);
    }
}
