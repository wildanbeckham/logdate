<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\{DB, Schema};

return new class extends Migration {
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('name', 80)->nullable()->after('username');
        });
        Schema::create('budget_plans', function (Blueprint $table) {
            $table->id();
            $table->string('month', 7)->unique();
            $table->json('incomes');
            $table->json('allocations');
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
        Schema::create('transactions', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('type', 10);
            $table->string('title', 120);
            $table->unsignedBigInteger('amount');
            $table->date('date')->index();
            $table->string('category', 60);
            $table->text('notes')->nullable();
            $table->json('attachments');
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
        if (DB::getDriverName() === 'pgsql') {
            // Same as the journal tables: closed to Supabase's public Data API.
            foreach (['budget_plans', 'transactions'] as $table) DB::statement("ALTER TABLE {$table} ENABLE ROW LEVEL SECURITY");
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('transactions');
        Schema::dropIfExists('budget_plans');
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn('name'));
    }
};
