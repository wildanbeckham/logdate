<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class Transaction extends Model
{
    use HasUuids;
    protected $fillable = ['type', 'title', 'amount', 'date', 'category', 'notes', 'attachments', 'user_id', 'updated_by'];
    // Storage paths stay on the server; files are served through an authenticated route.
    protected $hidden = ['attachments'];
    protected $appends = ['files'];
    protected function casts(): array { return ['attachments' => 'array', 'amount' => 'integer', 'user_id' => 'integer', 'updated_by' => 'integer']; }

    public function getFilesAttribute(): array
    {
        return array_map(fn ($file) => [
            'id' => $file['id'], 'name' => $file['name'], 'mime' => $file['mime'], 'size' => $file['size'],
            'user_id' => $file['user_id'], 'uploaded_at' => $file['uploaded_at'],
            'url' => "/api/transactions/{$this->id}/files/{$file['id']}",
        ], $this->attachments ?? []);
    }
}
