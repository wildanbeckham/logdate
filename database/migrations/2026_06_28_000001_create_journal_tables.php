<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('users', function (Blueprint $table) {
            $table->id();
            $table->string('username', 80)->unique();
            $table->string('password');
            $table->rememberToken();
            $table->timestamps();
        });
        Schema::create('settings', function (Blueprint $table) {
            $table->id();
            $table->string('names', 80);
            $table->date('anniversary')->default('2026-06-28');
            $table->string('tagline');
            $table->text('about');
            $table->timestamps();
        });
        Schema::create('memories', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('title', 120);
            $table->string('location', 180);
            $table->date('date')->index();
            $table->string('category', 40);
            $table->text('story')->nullable();
            $table->json('media');
            $table->timestamps();
        });
        Schema::create('schedules', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('title', 120);
            $table->string('location', 180);
            $table->date('date')->index();
            $table->string('category', 40);
            $table->string('time', 5);
            $table->text('notes')->nullable();
            $table->boolean('completed')->default(false);
            $table->timestamps();
        });
    }
    public function down(): void
    {
        foreach (['schedules', 'memories', 'settings', 'users'] as $table) Schema::dropIfExists($table);
    }
};
