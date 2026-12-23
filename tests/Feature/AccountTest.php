<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AccountTest extends TestCase
{
    use RefreshDatabase;

    private function body(array $override = []): array
    {
        return ['name' => 'Budi Baru', 'username' => 'budi', 'email' => 'budi@pim.test', 'role' => 'ADMIN_EVENT', 'unit' => 'SDM', ...$override];
    }

    public function test_super_admin_can_edit_an_account(): void
    {
        $this->signIn();
        $this->activeEvent();
        $user = User::factory()->create();

        $this->put("/users/{$user->id}", $this->body())->assertSessionHas('toast.title', 'Data akun diperbarui');

        $user->refresh();
        $this->assertSame('Budi Baru', $user->name);
        $this->assertSame('ADMIN_EVENT', $user->role->value);
    }

    public function test_edit_rejects_duplicate_username_but_allows_keeping_own(): void
    {
        $this->signIn();
        $this->activeEvent();
        $other = User::factory()->create(['username' => 'dipakai']);
        $user = User::factory()->create(['username' => 'budi', 'email' => 'budi@pim.test']);

        $this->put("/users/{$user->id}", $this->body())->assertSessionHasNoErrors();
        $this->put("/users/{$user->id}", $this->body(['username' => $other->username]))->assertSessionHasErrors('username');
    }

    public function test_super_admin_cannot_change_own_role(): void
    {
        $me = $this->signIn();
        $this->activeEvent();

        $this->put("/users/{$me->id}", $this->body(['username' => $me->username, 'email' => $me->email, 'role' => 'VIEWER']))
            ->assertSessionHasErrors();
        $this->assertSame(UserRole::SuperAdmin, $me->refresh()->role);
    }

    public function test_reset_password_replaces_the_old_one_and_shows_the_new_one_once(): void
    {
        $this->signIn();
        $this->activeEvent();
        $user = User::factory()->create(['username' => 'budi']);

        $response = $this->post("/users/{$user->id}/reset-password")->assertSessionHas('toast.title', 'Password direset');
        preg_match('/password baru: (\w+)/', session('toast.message'), $m);

        $this->post('/logout');
        $this->post('/login', ['username' => 'budi', 'password' => 'password'])->assertSessionHasErrors();
        $this->post('/login', ['username' => 'budi', 'password' => $m[1]])->assertRedirect('/dashboard');
    }

    public function test_create_uses_the_typed_password_or_generates_one(): void
    {
        $this->signIn();
        $this->activeEvent();

        $this->post('/users', $this->body(['username' => 'ketik', 'email' => 'ketik@pim.test', 'password' => 'rahasia123']))
            ->assertSessionHas('toast.title', 'Pengguna ditambahkan');
        $this->assertStringNotContainsString('rahasia123', (string) session('toast.message'));
        $this->post('/logout');
        $this->post('/login', ['username' => 'ketik', 'password' => 'rahasia123'])->assertRedirect('/dashboard');
        $this->post('/logout');

        $this->signIn();
        $this->post('/users', $this->body(['username' => 'acak', 'email' => 'acak@pim.test']));
        $this->assertStringContainsString('password sementara', (string) session('toast.message'));

        $this->post('/users', $this->body(['username' => 'pendek', 'email' => 'pendek@pim.test', 'password' => '123']))
            ->assertSessionHasErrors('password');
    }

    public function test_only_super_admin_can_manage_accounts(): void
    {
        $this->signIn(UserRole::AdminEvent);
        $user = User::factory()->create();

        $this->get('/users')->assertForbidden();
        $this->put("/users/{$user->id}", $this->body())->assertForbidden();
        $this->post("/users/{$user->id}/reset-password")->assertForbidden();
    }
}
