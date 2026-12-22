<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\Event;
use App\Models\Participant;
use App\Models\StageToken;
use App\Services\StageTokenService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DisplayAccessTest extends TestCase
{
    use RefreshDatabase;

    private const PAGES = ['/stage/%d', '/attendance-display/%d'];

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
    }

    private function token(Event $event): array
    {
        ['token' => $token, 'plain' => $plain] = app(StageTokenService::class)->create($event, 'Layar 1');

        return [$token, $plain];
    }

    public function test_logged_in_user_is_allowed(): void
    {
        $this->signIn(UserRole::Viewer);
        $event = $this->activeEvent();

        foreach (self::PAGES as $page) {
            $this->get(sprintf($page, $event->id))->assertOk();
        }
    }

    public function test_valid_token_in_header_or_query_is_allowed(): void
    {
        $event = $this->activeEvent();
        [$stored, $plain] = $this->token($event);

        foreach (self::PAGES as $page) {
            $url = sprintf($page, $event->id);
            $this->get($url, ['X-Stage-Token' => $plain])->assertOk();
            $this->get("{$url}?token={$plain}")->assertOk();
        }
        $this->assertNotNull($stored->refresh()->last_seen_at);
    }

    public function test_no_token_or_bad_token_is_forbidden(): void
    {
        $event = $this->activeEvent();
        $other = Event::factory()->create();
        [, $otherPlain] = $this->token($other);
        [$revoked, $revokedPlain] = $this->token($event);
        $revoked->update(['revoked_at' => now()]);
        [$expired, $expiredPlain] = $this->token($event);
        $expired->update(['expires_at' => now()->subMinute()]);

        foreach (self::PAGES as $page) {
            $url = sprintf($page, $event->id);
            $this->get($url)->assertForbidden();
            $this->get($url, ['X-Stage-Token' => 'tidak-dikenal'])->assertForbidden();
            $this->get($url, ['X-Stage-Token' => $otherPlain])->assertForbidden();
            $this->get($url, ['X-Stage-Token' => $revokedPlain])->assertForbidden();
            $this->get($url, ['X-Stage-Token' => $expiredPlain])->assertForbidden();
            $this->get("{$url}?token={$expiredPlain}")->assertForbidden();
        }
    }

    public function test_display_props_hide_card_numbers_but_admin_props_show_them(): void
    {
        $event = $this->activeEvent();
        Participant::factory()->attended()->create(['event_id' => $event->id, 'card_number' => '0009199999']);
        [, $plain] = $this->token($event);

        $display = $this->get("/stage/{$event->id}", ['X-Stage-Token' => $plain])->assertOk()->inertiaProps('pim');
        $this->assertSame('', $display['participants'][0]['cardNumber']);
        $this->assertNull($display['currentUser']);
        $this->assertSame([], $display['users']);
        $this->assertSame([], $display['activityLogs']);

        $this->signIn();
        $admin = $this->get('/participants')->assertOk()->inertiaProps('pim');
        $this->assertSame('0009199999', $admin['participants'][0]['cardNumber']);
    }

    public function test_creating_a_token_stores_only_its_hash(): void
    {
        $this->signIn();
        $event = $this->activeEvent();

        $response = $this->post('/stage-tokens', ['label' => 'Layar Utama'])->assertSessionHas('toast.title', 'Token layar panggung dibuat');
        $plain = $response->baseResponse->getSession()->get('stageToken')['token'];

        $stored = StageToken::firstOrFail();
        $this->assertSame(40, strlen($plain));
        $this->assertSame(hash('sha256', $plain), $stored->token_hash);
        $this->assertDatabaseMissing('stage_tokens', ['token_hash' => $plain]);
        $this->assertSame($event->id, $stored->event_id);
        $this->assertTrue($stored->expires_at->between(now()->addDays(6), now()->addDays(8)));

        auth()->logout();
        $this->get("/stage/{$event->id}", ['X-Stage-Token' => $plain])->assertOk();

        $this->signIn();
        $this->delete("/stage-tokens/{$stored->id}")->assertSessionHas('toast.title', 'Akses layar dicabut');
        auth()->logout();
        $this->get("/stage/{$event->id}", ['X-Stage-Token' => $plain])->assertForbidden();
    }
}
