<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class Memory extends Model
{
    use HasUuids;
    protected $fillable = ['title', 'location', 'date', 'category', 'story', 'media'];
    protected function casts(): array { return ['media' => 'array']; }
}
