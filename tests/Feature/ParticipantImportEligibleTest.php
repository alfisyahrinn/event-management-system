<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\AttendanceRecord;
use App\Models\Participant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** The Excel template (No, Nama, Badge, Unit Kerja, Card Number, Kategori, Eligible) and "Hapus Semua". */
class ParticipantImportEligibleTest extends TestCase
{
    use RefreshDatabase;

    private function sampleRows(): array
    {
        return [
            ['name' => 'Ahmad Fauzi', 'badge' => '001234', 'unit_kerja' => 'Produksi', 'card_number' => '0009876543', 'category' => 'TKO', 'eligible' => true],
            ['name' => 'Budi Santoso', 'badge' => '001235', 'unit_kerja' => 'Teknik & Pemeliharaan', 'card_number' => '0009876544', 'category' => 'TKNO', 'eligible' => false],
            ['name' => 'Siti Aisyah', 'badge' => '001236', 'unit_kerja' => 'Keuangan & Akuntansi', 'card_number' => '0009876545', 'category' => 'MAGANG'],
        ];
    }

    public function test_template_rows_import_with_leading_zeros_and_the_eligible_flag(): void
    {
        $this->signIn();
        $event = $this->activeEvent();

        $this->postJson('/participants/import', ['strategy' => 'SKIP', 'rows' => $this->sampleRows()])
            ->assertOk()->assertJsonPath('inserted', 3);

        $ahmad = Participant::where('event_id', $event->id)->where('badge', '001234')->firstOrFail();
        $this->assertSame('0009876543', $ahmad->card_number);
        $this->assertTrue($ahmad->is_active);
        $this->assertFalse(Participant::where('badge', '001235')->firstOrFail()->is_active, 'Eligible = Tidak');
        $siti = Participant::where('badge', '001236')->firstOrFail();
        $this->assertTrue($siti->is_active, 'no Eligible value means Ya');
        $this->assertSame('MAGANG', $siti->category->value);
    }

    public function test_update_only_changes_eligibility_when_the_file_has_that_column(): void
    {
        $this->signIn();
        $event = $this->activeEvent();
        Participant::factory()->create(['event_id' => $event->id, 'badge' => '001234', 'is_active' => false]);

        $row = ['name' => 'Ahmad Fauzi', 'badge' => '001234', 'unit_kerja' => 'Produksi', 'card_number' => null, 'category' => 'TKO'];

        $this->postJson('/participants/import', ['strategy' => 'UPDATE', 'rows' => [$row]])->assertOk()->assertJsonPath('updated', 1);
        $this->assertFalse(Participant::where('badge', '001234')->first()->is_active, 'column absent: unchanged');

        $this->postJson('/participants/import', ['strategy' => 'UPDATE', 'rows' => [[...$row, 'eligible' => true]]])->assertOk();
        $this->assertTrue(Participant::where('badge', '001234')->first()->is_active);
    }

    public function test_delete_all_removes_participants_and_check_ins_but_not_simulation_people(): void
    {
        $this->signIn();
        $event = $this->activeEvent();
        $people = $this->attendees($event, 3);
        Participant::factory()->count(2)->create(['event_id' => $event->id]);
        $sim = Participant::factory()->attended()->create(['event_id' => $event->id, 'is_simulation' => true]);
        AttendanceRecord::query()->create(['event_id' => $event->id, 'participant_id' => $people->first()->id, 'checked_in_at' => now(), 'desk_name' => 'A', 'operator_name' => 'x', 'hat_eligible' => false]);

        $this->post('/participants/delete-all', ['confirm' => 'hapus semua'])->assertSessionHasErrors('confirm');
        $this->assertSame(5, Participant::where('is_simulation', false)->count(), 'nothing changes without the exact words');

        $this->post('/participants/delete-all', ['confirm' => 'HAPUS SEMUA'])->assertSessionHas('toast.title', 'Semua peserta dihapus');

        $this->assertSame(0, Participant::where('is_simulation', false)->count());
        $this->assertSame(0, AttendanceRecord::count());
        $this->assertTrue(Participant::whereKey($sim->id)->exists());
        $this->assertDatabaseHas('activity_logs', ['action' => 'Hapus Semua Peserta']);

        // import works again straight away, numbering restarts
        $this->postJson('/participants/import', ['strategy' => 'SKIP', 'rows' => $this->sampleRows()])->assertOk()->assertJsonPath('inserted', 3);
        $this->assertSame([1, 2, 3], Participant::where('is_simulation', false)->orderBy('no')->pluck('no')->all());
    }

    public function test_delete_can_be_limited_to_one_category_with_a_matching_phrase(): void
    {
        $this->signIn();
        $event = $this->activeEvent();
        Participant::factory()->count(2)->create(['event_id' => $event->id, 'category' => 'TKO']);
        Participant::factory()->count(3)->create(['event_id' => $event->id, 'category' => 'TKNO']);
        Participant::factory()->count(1)->create(['event_id' => $event->id, 'category' => 'MAGANG']);

        $this->post('/participants/delete-all', ['category' => 'TKNO', 'confirm' => 'HAPUS SEMUA'])->assertSessionHasErrors('confirm');
        $this->post('/participants/delete-all', ['category' => 'BUKAN', 'confirm' => 'HAPUS BUKAN'])->assertSessionHasErrors('category');
        $this->assertSame(6, Participant::count());

        $this->post('/participants/delete-all', ['category' => 'TKNO', 'confirm' => 'HAPUS TKNO'])->assertSessionHas('toast.title', 'Peserta TKNO dihapus');

        $this->assertSame(0, Participant::where('category', 'TKNO')->count());
        $this->assertSame(3, Participant::count(), 'TKO and Magang stay');
    }

    public function test_a_category_with_winners_is_protected_but_the_others_can_still_go(): void
    {
        $this->signIn();
        $event = $this->activeEvent();
        $prize = $this->prize($event, 1);
        $winner = Participant::factory()->attended()->create(['event_id' => $event->id, 'category' => 'TKNO']);
        Participant::factory()->count(2)->create(['event_id' => $event->id, 'category' => 'TKO', 'is_active' => false]); // never drawn
        $this->postJson("/live/events/{$event->id}/draws", ['prize_id' => $prize->id, 'slot_index' => 0])->assertOk()
            ->assertJsonPath('result.participantId', (string) $winner->id);

        $this->post('/participants/delete-all', ['category' => 'TKNO', 'confirm' => 'HAPUS TKNO'])->assertSessionHasErrors();
        $this->assertTrue(Participant::whereKey($winner->id)->exists());

        $this->post('/participants/delete-all', ['category' => 'TKO', 'confirm' => 'HAPUS TKO'])->assertSessionHasNoErrors();
        $this->assertSame(0, Participant::where('category', 'TKO')->count());
    }

    public function test_delete_all_is_refused_once_somebody_has_been_drawn_and_for_other_roles(): void
    {
        $this->signIn();
        $event = $this->activeEvent();
        $prize = $this->prize($event, 1);
        $this->attendees($event, 2);
        $this->postJson("/live/events/{$event->id}/draws", ['prize_id' => $prize->id, 'slot_index' => 0])->assertOk();

        $this->post('/participants/delete-all', ['confirm' => 'HAPUS SEMUA'])->assertSessionHasErrors();
        $this->assertSame(2, Participant::where('is_simulation', false)->count());

        $this->signIn(UserRole::OperatorLuckyDraw);
        $this->post('/participants/delete-all', ['confirm' => 'HAPUS SEMUA'])->assertForbidden();
    }

    public function test_tkno_fast_action_makes_only_the_listed_badges_eligible(): void
    {
        $this->signIn();
        $event = $this->activeEvent();
        $listed = Participant::factory()->create(['event_id' => $event->id, 'category' => 'TKNO', 'badge' => 'IMR06292', 'is_active' => false]);
        $other = Participant::factory()->create(['event_id' => $event->id, 'category' => 'TKNO', 'badge' => 'IMR99999', 'is_active' => true]);
        $tko = Participant::factory()->create(['event_id' => $event->id, 'category' => 'TKO', 'is_active' => true]);

        $this->post('/participants/eligible-tkno')->assertSessionHas('toast.title', 'TKNO eligible diperbarui');

        $this->assertTrue($listed->fresh()->is_active);
        $this->assertFalse($other->fresh()->is_active);
        $this->assertTrue($tko->fresh()->is_active, 'other categories untouched');
        $this->assertTrue(Participant::eligible()->whereKey($listed->id)->exists(), 'no check-in needed');

        $this->signIn(UserRole::OperatorLuckyDraw);
        $this->post('/participants/eligible-tkno')->assertForbidden();
    }
}
