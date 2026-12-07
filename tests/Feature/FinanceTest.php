<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Foundation\Testing\TestCase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\{Hash, Storage};

class FinanceTest extends TestCase
{
    use RefreshDatabase;

    private function owner(): User
    {
        return User::create(['id' => 1, 'name' => 'Wildan', 'username' => 'wildan', 'password' => 'rahasia-wildan']);
    }

    public function test_finance_is_private(): void
    {
        $this->getJson('/api/finance')->assertUnauthorized();
        $this->putJson('/api/budgets/2026-12', [])->assertUnauthorized();
        $this->postJson('/api/transactions', [])->assertUnauthorized();
        $this->postJson('/api/accounts', [])->assertUnauthorized();
        $this->getJson('/api/transactions/x/files/y')->assertUnauthorized();
    }

    public function test_partner_account_is_limited_to_two_and_both_see_the_same_data(): void
    {
        $this->actingAs($this->owner());
        $this->postJson('/api/accounts', ['name' => 'Febi', 'username' => 'wildan', 'password' => 'rahasia-febi'])->assertUnprocessable();
        $this->postJson('/api/accounts', ['name' => 'Febi', 'username' => 'febi', 'password' => 'rahasia-febi'])->assertCreated()->assertJsonPath('id', 2);
        $this->postJson('/api/accounts', ['name' => 'Lain', 'username' => 'lain', 'password' => 'rahasia-lain'])->assertConflict();
        $this->assertDatabaseCount('users', 2);

        $this->postJson('/api/transactions', ['type' => 'expense', 'title' => 'Belanja', 'amount' => 250000, 'date' => '2026-12-05', 'category' => 'Belanja Bulanan'])->assertCreated();
        $this->postJson('/api/logout')->assertOk();
        $this->postJson('/api/login', ['username' => 'febi', 'password' => 'rahasia-febi'])->assertOk()->assertJsonPath('user.name', 'Febi');
        $this->getJson('/api/finance')->assertOk()->assertJsonCount(2, 'users')->assertJsonPath('transactions.0.user_id', 1)->assertJsonPath('transactions.0.amount', 250000);
    }

    public function test_account_update_requires_current_password_to_change_it(): void
    {
        $this->actingAs($this->owner());
        $this->putJson('/api/account', ['name' => 'Wil', 'username' => 'wildan', 'current_password' => 'salah', 'password' => 'baru-sekali'])->assertUnprocessable();
        $this->putJson('/api/account', ['name' => 'Wil', 'username' => 'wildan2'])->assertOk()->assertJsonPath('name', 'Wil');
        $this->putJson('/api/account', ['name' => 'Wil', 'username' => 'wildan2', 'current_password' => 'rahasia-wildan', 'password' => 'baru-sekali'])->assertOk();
        $this->assertTrue(Hash::check('baru-sekali', User::find(1)->password));
    }

    public function test_budget_plan_is_saved_per_month(): void
    {
        $this->actingAs($this->owner());
        $plan = [
            'incomes' => [['id' => 'a', 'label' => 'Gaji Wildan', 'amount' => 8000000, 'user_id' => 1], ['id' => 'b', 'label' => 'Gaji Febi', 'amount' => 6000000, 'user_id' => null]],
            'allocations' => [
                ['id' => 'c', 'name' => 'Untuk keluarga Febi', 'amount' => 1500000, 'items' => []],
                ['id' => 'd', 'name' => 'Uang bulanan', 'amount' => 5000000, 'items' => [['id' => 'e', 'name' => 'Dapur', 'amount' => 3000000]]],
            ],
        ];
        $this->putJson('/api/budgets/2026-13', $plan)->assertNotFound();
        $this->putJson('/api/budgets/2026-12', [...$plan, 'incomes' => [['id' => 'a', 'label' => 'Gaji', 'amount' => -5, 'user_id' => 1]]])->assertUnprocessable();
        $this->putJson('/api/budgets/2026-12', $plan)->assertOk()->assertJsonPath('updated_by', 1);
        $plan['allocations'][1]['items'][] = ['id' => 'f', 'name' => 'Listrik', 'amount' => 500000];
        $this->putJson('/api/budgets/2026-12', $plan)->assertOk();
        $this->assertDatabaseCount('budget_plans', 1);
        $this->getJson('/api/finance')->assertJsonPath('budgets.0.allocations.1.items.1.name', 'Listrik');
        $this->deleteJson('/api/budgets/2026-12')->assertOk();
        $this->assertDatabaseCount('budget_plans', 0);
    }

    public function test_transactions_keep_files_private_and_record_the_uploader(): void
    {
        Storage::fake('finance');
        $owner = $this->owner();
        $partner = User::create(['id' => 2, 'name' => 'Febi', 'username' => 'febi', 'password' => 'rahasia-febi']);
        $this->actingAs($owner);
        $values = ['type' => 'expense', 'title' => 'Listrik', 'amount' => 450000, 'date' => '2026-12-03', 'category' => 'Listrik & Air', 'notes' => ''];
        $this->post('/api/transactions', [...$values, 'files' => [UploadedFile::fake()->create('virus.php', 1, 'application/x-php')]], ['Accept' => 'application/json'])->assertUnprocessable();
        $this->post('/api/transactions', [...$values, 'amount' => 0], ['Accept' => 'application/json'])->assertUnprocessable();
        $created = $this->post('/api/transactions', [...$values, 'files' => [UploadedFile::fake()->image('struk.jpg'), UploadedFile::fake()->create('tagihan.pdf', 20, 'application/pdf')]], ['Accept' => 'application/json'])
            ->assertCreated()->assertJsonMissingPath('attachments')->assertJsonPath('files.0.user_id', 1)->assertJsonPath('files.1.name', 'tagihan.pdf')->json();
        $this->get($created['files'][0]['url'])->assertOk()->assertHeader('Cache-Control', 'no-store, private');

        $this->actingAs($partner);
        $updated = $this->post("/api/transactions/{$created['id']}", [...$values, 'title' => 'Listrik Desember', 'keep' => [$created['files'][1]['id']], 'files' => [UploadedFile::fake()->image('bukti.png')]], ['Accept' => 'application/json'])
            ->assertOk()->assertJsonPath('title', 'Listrik Desember')->assertJsonPath('user_id', 1)->assertJsonPath('updated_by', 2)->assertJsonCount(2, 'files')->json();
        $this->assertSame(2, $updated['files'][1]['user_id']);
        $this->get($created['files'][0]['url'])->assertNotFound();
        $this->assertCount(2, Storage::disk('finance')->allFiles('finance'));

        $this->deleteJson("/api/transactions/{$created['id']}")->assertOk();
        $this->assertCount(0, Storage::disk('finance')->allFiles('finance'));
    }

    public function test_seeder_creates_partner_once_from_environment(): void
    {
        config(['auth.owner' => ['name' => 'Wildan', 'username' => 'wildan', 'password' => 'rahasia-wildan'], 'auth.partner' => ['name' => 'Febi', 'username' => 'febi', 'password' => 'rahasia-febi']]);
        $this->seed(DatabaseSeeder::class);
        config(['auth.partner.password' => 'password-lain']);
        $this->seed(DatabaseSeeder::class);
        $this->assertDatabaseCount('users', 2);
        $this->assertTrue(Hash::check('rahasia-febi', User::find(2)->password));
        $this->assertSame('Febi', User::find(2)->name);
    }
}
