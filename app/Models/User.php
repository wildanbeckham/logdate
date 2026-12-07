<?php

namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;

class User extends Authenticatable
{
    public const MAX_ACCOUNTS = 2;
    protected $fillable = ['id', 'username', 'name', 'password'];
    protected $hidden = ['password', 'remember_token'];
    protected function casts(): array { return ['password' => 'hashed']; }

    public function profile(): array
    {
        return ['id' => $this->id, 'username' => $this->username, 'name' => $this->name ?: $this->username];
    }
}
