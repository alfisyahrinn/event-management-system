<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\ActivityLog;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    private const WRONG = 'Username atau password salah.';

    public function test_login_by_username_and_by_email(): void
    {
        $user = User::factory()->create(['username' => 'budi', 'email' => 'budi@pim.test']);

        $this->post('/login', ['username' => 'budi', 'password' => 'password'])->assertRedirect('/dashboard');
        $this->assertAuthenticatedAs($user);
        $this->assertNotNull($user->refresh()->last_login_at);
        $this->assertTrue(ActivityLog::where('action', 'Login')->exists());

        $this->post('/logout');
        $this->assertGuest();

        $this->post('/login', ['username' => 'Budi@PIM.test', 'password' => 'password'])->assertRedirect('/dashboard');
        $this->assertAuthenticatedAs($user);
    }

    public function test_wrong_password_and_inactive_user_get_the_same_message(): void
    {
        User::factory()->create(['username' => 'aktif']);
        User::factory()->create(['username' => 'mati', 'is_active' => false]);

        $this->post('/login', ['username' => 'aktif', 'password' => 'salah'])->assertSessionHasErrors(['username' => self::WRONG]);
        $this->post('/login', ['username' => 'mati', 'password' => 'password'])->assertSessionHasErrors(['username' => self::WRONG]);
        $this->post('/login', ['username' => 'tidakada', 'password' => 'password'])->assertSessionHasErrors(['username' => self::WRONG]);
        $this->assertGuest();
    }

    public function test_session_id_is_regenerated_on_login(): void
    {
        User::factory()->create(['username' => 'budi']);
        $this->get('/login');
        $before = session()->getId();

        $this->post('/login', ['username' => 'budi', 'password' => 'password']);

        $this->assertNotSame($before, session()->getId());
    }

    public function test_logout_ends_the_session_and_is_logged(): void
    {
        $this->signIn();

        $this->post('/logout')->assertRedirect('/login');

        $this->assertGuest();
        $this->assertTrue(ActivityLog::where('action', 'Logout')->exists());
    }

    public function test_guests_are_redirected_to_login_and_root_redirects(): void
    {
        foreach (['/dashboard', '/events', '/participants', '/winners'] as $path) {
            $this->get($path)->assertRedirect('/login');
        }
        $this->get('/')->assertRedirect('/login');

        $this->signIn();
        $this->get('/')->assertRedirect('/dashboard');
    }

    public function test_sixth_bad_attempt_in_a_minute_is_throttled(): void
    {
        User::factory()->create(['username' => 'budi']);

        foreach (range(1, 5) as $i) {
            $this->post('/login', ['username' => 'budi', 'password' => 'salah'])->assertSessionHasErrors('username');
        }

        $this->post('/login', ['username' => 'budi', 'password' => 'salah'])->assertStatus(429);
        $this->post('/login', ['username' => 'budi', 'password' => 'password'])->assertStatus(429);
    }

    public function test_lucky_draw_operator_can_draw_but_not_scan(): void
    {
        $this->signIn(UserRole::OperatorLuckyDraw);
        $event = $this->activeEvent();
        $prize = $this->prize($event, 1);
        $p = $this->attendees($event, 1)->first();

        $this->postJson("/live/events/{$event->id}/draws", ['prize_id' => $prize->id, 'slot_index' => 0])->assertOk();
        $this->postJson("/live/events/{$event->id}/attendance/scan", ['card_number' => $p->card_number])->assertForbidden();
        $this->post('/participants', [])->assertForbidden();
    }

    public function test_viewer_can_open_pages_but_cannot_post_anything(): void
    {
        $this->signIn(UserRole::Viewer);
        $event = $this->activeEvent();
        $prize = $this->prize($event, 1);
        $this->withoutVite();

        foreach (['/dashboard', '/events', '/participants', '/prizes', '/winners', '/lucky-draw/history', '/activity-logs'] as $path) {
            $this->get($path)->assertOk();
        }
        $this->get('/users')->assertForbidden();

        $this->post('/participants', [])->assertForbidden();
        $this->post('/prizes', [])->assertForbidden();
        $this->post('/events', [])->assertForbidden();
        $this->post('/stage-tokens', [])->assertForbidden();
        $this->postJson("/live/events/{$event->id}/draws", ['prize_id' => $prize->id, 'slot_index' => 0])->assertForbidden();
        $this->postJson("/live/events/{$event->id}/attendance/scan", ['card_number' => '1'])->assertForbidden();
        $this->postJson("/live/events/{$event->id}/draws/reset", ['reason' => 'x'])->assertForbidden();
    }
}
