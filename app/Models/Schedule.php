<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class Schedule extends Model
{
    use HasUuids;
    protected $fillable = ['title', 'location', 'date', 'category', 'time', 'notes', 'completed'];
    protected function casts(): array { return ['completed' => 'boolean']; }
}
