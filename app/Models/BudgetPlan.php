<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class BudgetPlan extends Model
{
    protected $fillable = ['month', 'incomes', 'allocations', 'updated_by'];
    protected function casts(): array { return ['incomes' => 'array', 'allocations' => 'array', 'updated_by' => 'integer']; }
}
