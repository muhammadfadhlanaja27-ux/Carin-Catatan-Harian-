<?php

return [
    'file' => ':Attribute harus berupa file.',
    'mimes' => ':Attribute harus berupa file dengan tipe: :values.',
    'max' => [
        'file' => ':Attribute tidak boleh lebih besar dari :max kilobyte.',
        'numeric' => ':Attribute tidak boleh lebih besar dari :max.',
        'array' => ':Attribute tidak boleh lebih dari :max item.',
    ],
    'uploaded' => ':Attribute gagal diunggah.',
    'required' => ':Attribute wajib diisi.',
    'string' => ':Attribute harus berupa teks.',
    'integer' => ':Attribute harus berupa angka.',
    'boolean' => ':Attribute harus berupa ya atau tidak.',
    'email' => ':Format email tidak valid.',
    'date' => ':Format tanggal tidak valid.',
    'date_format' => ':Format tanggal tidak sesuai.',
    'exists' => ':Attribute yang dipilih tidak valid.',
    'unique' => ':Attribute sudah ada.',
    'image' => ':Attribute harus berupa gambar.',
    'custom' => [
        'attribute-names' => [
            'attachments.*' => 'foto',
            'attachments' => 'foto',
            'activity_date' => 'tanggal kegiatan',
            'title' => 'judul aktivitas',
            'description' => 'rincian pekerjaan',
            'task_id' => 'tugas',
            'issue' => 'kendala',
            'solution' => 'solusi',
            'tags.*' => 'tag',
            'tags' => 'tag',
            'captions.*' => 'keterangan foto',
            'captions' => 'keterangan foto',
        ],
    ],
];