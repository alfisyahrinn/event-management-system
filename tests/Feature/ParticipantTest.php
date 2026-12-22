<?php

namespace Tests\Feature;

use App\Models\Participant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ParticipantTest extends TestCase
{
    use RefreshDatabase;

    private function payload(array $override = []): array
    {
        return ['name' => 'Budi', 'badge' => '000123', 'unit_kerja' => 'K3', 'card_number' => '0001234567', 'category' => 'TKO', ...$override];
    }

    public function test_create_keeps_leading_zeros_and_numbers_participants(): void
    {
        $this->signIn();
        $event = $this->activeEvent();
        Participant::factory()->count(2)->create(['event_id' => $event->id]);

        $this->post('/participants', $this->payload())->assertSessionHas('toast.tone', 'success');

        $p = Participant::where('badge', '000123')->firstOrFail();
        $this->assertSame(3, $p->no);
        $this->assertSame('0001234567', $p->card_number);
        $this->assertTrue($p->is_active);
        $this->assertNull($p->attended_at);
    }

    public function test_create_rejects_duplicate_badge_and_card_and_missing_fields(): void
    {
        $this->signIn();
        $event = $this->activeEvent();
        Participant::factory()->create(['event_id' => $event->id, 'badge' => '000123', 'card_number' => '0001234567']);

        $this->post('/participants', $this->payload(['card_number' => '999']))
            ->assertSessionHasErrors(['badge' => 'Badge 000123 sudah terdaftar pada acara ini.']);
        $this->post('/participants', $this->payload(['badge' => '777']))
            ->assertSessionHasErrors(['card_number' => 'Card Number 0001234567 sudah digunakan peserta lain.']);
        $this->post('/participants', $this->payload(['name' => '']))
            ->assertSessionHasErrors(['name' => 'Nama, Badge, dan Unit Kerja wajib diisi.']);
        $this->assertSame(1, Participant::count());
    }

    public function test_same_badge_is_allowed_in_another_event(): void
    {
        $this->signIn();
        $this->activeEvent();
        Participant::factory()->create(['badge' => '000123']); // other event

        $this->post('/participants', $this->payload())->assertSessionHasNoErrors();
        $this->assertSame(2, Participant::where('badge', '000123')->count());
    }

    public function test_update_applies_same_uniqueness_rules_except_self(): void
    {
        $this->signIn();
        $event = $this->activeEvent();
        $a = Participant::factory()->create(['event_id' => $event->id, 'badge' => 'A1', 'card_number' => 'C1']);
        Participant::factory()->create(['event_id' => $event->id, 'badge' => 'B1', 'card_number' => 'C2']);

        $this->put("/participants/{$a->id}", $this->payload(['badge' => 'B1', 'card_number' => 'C1']))
            ->assertSessionHasErrors(['badge' => 'Badge B1 sudah digunakan peserta lain.']);
        $this->put("/participants/{$a->id}", $this->payload(['badge' => 'A1', 'card_number' => 'C2']))
            ->assertSessionHasErrors(['card_number' => 'Card Number C2 sudah digunakan peserta lain.']);

        $this->put("/participants/{$a->id}", $this->payload(['badge' => 'A1', 'card_number' => 'C1', 'name' => 'Baru']))
            ->assertSessionHas('toast.title', 'Data peserta diperbarui');
        $this->assertSame('Baru', $a->refresh()->name);
    }

    public function test_toggle_active_flips_state(): void
    {
        $this->signIn();
        $p = Participant::factory()->create(['event_id' => $this->activeEvent()->id]);

        $this->patch("/participants/{$p->id}/toggle");
        $this->assertFalse($p->refresh()->is_active);
        $this->patch("/participants/{$p->id}/toggle");
        $this->assertTrue($p->refresh()->is_active);
    }

    public function test_delete_works_but_is_blocked_after_official_draw(): void
    {
        $this->signIn();
        $event = $this->activeEvent();
        $prize = $this->prize($event, 1);
        $winner = $this->attendees($event, 1)->first();
        $other = Participant::factory()->create(['event_id' => $event->id]);

        $this->delete("/participants/{$other->id}")->assertSessionHas('toast.title', 'Peserta berhasil dihapus');
        $this->assertModelMissing($other);

        $this->postJson("/live/events/{$event->id}/draws", ['prize_id' => $prize->id, 'slot_index' => 0])->assertOk();
        $this->delete("/participants/{$winner->id}")->assertSessionHasErrors([
            'form' => 'Peserta sudah tercatat dalam pengundian resmi sehingga tidak boleh dihapus permanen. Gunakan opsi Nonaktifkan.',
        ]);
        $this->assertModelExists($winner);
    }

    public function test_bulk_activate_and_deactivate(): void
    {
        $this->signIn();
        $event = $this->activeEvent();
        $ps = Participant::factory()->count(3)->create(['event_id' => $event->id]);
        $ids = $ps->take(2)->pluck('id')->all();

        $this->post('/participants/bulk', ['ids' => $ids, 'active' => false])->assertSessionHas('toast.title', '2 peserta diperbarui');
        $this->assertSame(1, Participant::where('is_active', true)->count());

        $this->post('/participants/bulk', ['ids' => $ids, 'active' => true]);
        $this->assertSame(3, Participant::where('is_active', true)->count());
    }

    public function test_import_skip_update_and_card_clash(): void
    {
        $this->signIn();
        $event = $this->activeEvent();
        Participant::factory()->create(['event_id' => $event->id, 'name' => 'Lama', 'badge' => '000111', 'card_number' => '0001']);
        Participant::factory()->create(['event_id' => $event->id, 'badge' => '000222', 'card_number' => '0002']);
        $row = fn (string $badge, ?string $card) => ['name' => 'Baru', 'badge' => $badge, 'unit_kerja' => 'HR', 'card_number' => $card, 'category' => 'TKNO'];
        $rows = [$row('000111', '0001'), $row('000333', '0003'), $row('000444', '0002')]; // existing / new / card clash

        $this->postJson('/participants/import', ['strategy' => 'SKIP', 'rows' => $rows])
            ->assertOk()->assertExactJson(['inserted' => 1, 'updated' => 0, 'skipped' => 2]);
        $this->assertSame('Lama', Participant::where('badge', '000111')->value('name'));

        $new = Participant::where('badge', '000333')->first();
        $this->assertTrue($new->is_active);
        $this->assertNull($new->attended_at);
        $this->assertSame(3, $new->no);

        $this->postJson('/participants/import', ['strategy' => 'UPDATE', 'rows' => $rows])
            ->assertOk()->assertExactJson(['inserted' => 0, 'updated' => 2, 'skipped' => 1]);
        $this->assertSame('Baru', Participant::where('badge', '000111')->value('name'));
        $this->assertSame('TKNO', Participant::where('badge', '000111')->first()->category->value);
        $this->assertDatabaseMissing('participants', ['badge' => '000444']);
    }

    public function test_import_validates_strategy(): void
    {
        $this->signIn();
        $this->activeEvent();
        $this->postJson('/participants/import', ['strategy' => 'X', 'rows' => []])->assertStatus(422);
    }
}
