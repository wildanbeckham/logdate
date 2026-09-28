<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Foundation\Testing\TestCase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\{Hash, Storage};

class JournalTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_gallery_and_owner_authentication(): void
    {
        $this->seed(DatabaseSeeder::class);
        $this->get('/')->assertOk()->assertSee('csrf-token');
        $this->getJson('/api/data')->assertOk()->assertJsonPath('settings.anniversary', '2026-06-28')->assertJsonPath('settings.names', 'Febi Herlina Wati & Wildan Beckham Surtanik')->assertJsonCount(0, 'memories')->assertJsonCount(0, 'schedules');
        $this->getJson('/api/session')->assertJsonPath('needsSetup', true);
        $this->postJson('/api/memories', [])->assertUnauthorized();
        $this->putJson('/api/settings', [])->assertUnauthorized();
        $this->postJson('/api/upload', [])->assertUnauthorized();
        $this->postJson('/api/setup', ['username' => 'kita', 'password' => '123'])->assertUnprocessable();
        $this->postJson('/api/setup', ['username' => 'kita', 'password' => 'kenangan-kita'])->assertOk()->assertJsonStructure(['csrf']);
        $this->assertTrue(Hash::check('kenangan-kita', User::first()->password));
        $this->postJson('/api/setup', ['username' => 'lain', 'password' => 'kenangan-lain'])->assertConflict();
        $this->postJson('/api/logout')->assertOk();
        $this->postJson('/api/login', ['username' => 'kita', 'password' => 'salah'])->assertUnprocessable();
        $this->postJson('/api/login', ['username' => 'kita', 'password' => 'kenangan-kita'])->assertOk();
        $this->getJson('/api/session')->assertJsonPath('authenticated', true);
    }

    public function test_deployment_seed_keeps_existing_owner_and_settings(): void
    {
        config(['auth.owner' => ['username' => 'pemilik', 'password' => 'password-test-only']]);
        $this->seed(DatabaseSeeder::class);
        $this->assertTrue(Hash::check('password-test-only', User::first()->password));
        \App\Models\Setting::first()->update(['tagline' => 'Cerita kami.']);
        config(['auth.owner.password' => 'different-test-password']);
        $this->seed(DatabaseSeeder::class);
        $this->assertDatabaseCount('users', 1);
        $this->assertTrue(Hash::check('password-test-only', User::first()->password));
        $this->assertDatabaseHas('settings', ['tagline' => 'Cerita kami.']);
        $this->assertDatabaseCount('memories', 0);
        $this->assertDatabaseCount('schedules', 0);
    }

    public function test_media_memory_schedule_and_settings_lifecycle(): void
    {
        $this->seed(DatabaseSeeder::class);
        $this->actingAs(User::create(['username' => 'kita', 'password' => 'kenangan-kita']));
        Storage::fake('public');
        $this->postJson('/api/upload', ['files' => [UploadedFile::fake()->create('bad.php', 1, 'application/x-php')]])->assertUnprocessable();
        $this->postJson('/api/upload', ['files' => [UploadedFile::fake()->image('large.jpg')->size(61441)]])->assertUnprocessable();
        $upload = $this->postJson('/api/upload', ['files' => [UploadedFile::fake()->image('senja.jpg'), UploadedFile::fake()->create('video.mp4', 20, 'video/mp4')]])->assertCreated()->assertJsonPath('0.type', 'image')->assertJsonPath('1.type', 'video')->json();
        Storage::disk('public')->assertExists(substr($upload[0]['url'], 9));
        $memory = ['title' => 'Sore kita', 'location' => 'Bali', 'date' => '2026-09-28', 'category' => 'Pantai', 'story' => 'Cerita kecil.', 'media' => $upload];
        $this->postJson('/api/memories', [...$memory, 'date' => '2026-02-30'])->assertUnprocessable();
        $this->postJson('/api/memories', [...$memory, 'media' => [['url' => 'javascript:alert(1)', 'type' => 'image', 'name' => 'bad']]])->assertUnprocessable();
        $id = $this->postJson('/api/memories', $memory)->assertCreated()->json('id');
        $this->putJson("/api/memories/$id", [...$memory, 'title' => 'Senja kita'])->assertOk()->assertJsonPath('title', 'Senja kita');
        $this->assertDatabaseHas('memories', ['id' => $id, 'title' => 'Senja kita']);
        $schedule = ['title' => 'Date berikutnya', 'location' => 'Ancol', 'date' => '2026-10-04', 'time' => '16:30', 'category' => 'Outdoor', 'notes' => '', 'completed' => false];
        $this->postJson('/api/schedules', [...$schedule, 'time' => '25:00'])->assertUnprocessable();
        $sid = $this->postJson('/api/schedules', $schedule)->assertCreated()->json('id');
        $this->putJson("/api/schedules/$sid", [...$schedule, 'completed' => true])->assertOk()->assertJsonPath('completed', true);
        $this->putJson('/api/settings', ['names' => 'Arga & Nara', 'anniversary' => '2026-06-28', 'tagline' => 'Selalu bersama.', 'about' => 'Ini cerita kita.'])->assertOk();
        $this->getJson('/api/data')->assertJsonPath('settings.names', 'Arga & Nara')->assertJsonCount(1, 'memories');
        $this->deleteJson("/api/memories/$id")->assertOk();
        $this->deleteJson("/api/schedules/$sid")->assertOk();
        $this->assertDatabaseMissing('memories', ['id' => $id]);
        $this->assertDatabaseMissing('schedules', ['id' => $sid]);
        $this->putJson('/api/memories/not-found', $memory)->assertNotFound();
    }

    public function test_cloud_media_urls_stay_in_the_configured_bucket(): void
    {
        $this->actingAs(User::create(['username' => 'kita', 'password' => 'kenangan-kita']));
        Storage::fake('public', ['url' => 'https://example.supabase.co/storage/v1/object/public/memories']);
        $media = $this->postJson('/api/upload', ['files' => [UploadedFile::fake()->image('foto.jpg')]])->assertCreated()->json();
        $this->assertStringStartsWith('https://example.supabase.co/storage/v1/object/public/memories/memories/', $media[0]['url']);
        $values = ['title' => 'Kita', 'location' => 'Jakarta', 'date' => '2026-06-28', 'category' => 'Quality Time', 'story' => '', 'media' => $media];
        $this->postJson('/api/memories', $values)->assertCreated();
        $values['media'][0]['url'] = str_replace('example.supabase.co', 'other.supabase.co', $media[0]['url']);
        $this->postJson('/api/memories', $values)->assertUnprocessable();
    }
}
