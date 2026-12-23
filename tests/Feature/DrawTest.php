<?php

namespace Tests\Feature;

use App\Enums\DrawMode;
use App\Enums\DrawResultStatus;
use App\Enums\PrizeStatus;
use App\Enums\UserRole;
use App\Models\DrawResult;
use App\Models\Participant;
use App\Models\StageState;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class DrawTest extends TestCase
{
    use RefreshDatabase;

    private function draw(int $eventId, int $prizeId, int $slot, ?string $mode = null)
    {
        return $this->postJson("/live/events/{$eventId}/draws", array_filter([
            'prize_id' => $prizeId, 'slot_index' => $slot, 'mode' => $mode,
        ], fn ($v) => $v !== null));
    }

    public function test_draw_picks_only_active_attended_participants(): void
    {
        $this->signIn();
        $event = $this->activeEvent();
        $prize = $this->prize($event, 5);
        Participant::factory()->count(5)->create(['event_id' => $event->id, 'category' => 'MAGANG']);  // not attended
        Participant::factory()->count(3)->attended()->create(['event_id' => $event->id, 'is_active' => false]); // inactive
        $eligible = $this->attendees($event, 4);

        foreach (range(0, 3) as $slot) {
            $response = $this->draw($event->id, $prize->id, $slot)->assertOk();
            $this->assertContains((int) $response->json('result.participantId'), $eligible->pluck('id')->all());
        }

        $this->assertSame(4, DrawResult::count());
        $this->assertSame(4, DrawResult::query()->distinct()->count('participant_id'), 'nobody may win twice');
    }

    public function test_tko_and_tkno_can_win_without_checking_in_but_magang_cannot(): void
    {
        $this->signIn();
        $event = $this->activeEvent();
        $prize = $this->prize($event, 3);
        Participant::factory()->create(['event_id' => $event->id, 'category' => 'TKNO', 'is_active' => false]); // inactive TKNO
        Participant::factory()->count(2)->create(['event_id' => $event->id, 'category' => 'MAGANG']); // not attended
        Participant::factory()->create(['event_id' => $event->id, 'category' => 'TKO', 'is_active' => false]); // inactive TKO
        $tko = Participant::factory()->create(['event_id' => $event->id, 'category' => 'TKO']);        // no check-in needed
        $tkno = Participant::factory()->create(['event_id' => $event->id, 'category' => 'TKNO']);      // no check-in needed

        $this->draw($event->id, $prize->id, 0)->assertOk();
        $this->draw($event->id, $prize->id, 1)->assertOk();
        $this->assertEqualsCanonicalizing([(string) $tko->id, (string) $tkno->id], DrawResult::pluck('participant_id')->map(fn ($i) => (string) $i)->all());
        $this->draw($event->id, $prize->id, 2)->assertStatus(422); // Magang has not checked in

        Participant::query()->where('category', 'MAGANG')->first()->update(['attended_at' => now()]);
        $this->draw($event->id, $prize->id, 2)->assertOk();
    }

    public function test_new_result_is_confirmed_with_snapshot_and_marks_prize_and_event(): void
    {
        $user = $this->signIn();
        $event = $this->activeEvent();
        $prize = $this->prize($event, 1, ['tier_name' => 'Hadiah 9', 'product_name' => 'Oven']);
        $winner = $this->attendees($event, 1)->first();

        $json = $this->draw($event->id, $prize->id, 0)->assertOk()->json();

        $this->assertSame('CONFIRMED', $json['result']['status']);
        $this->assertSame('Terverifikasi Absensi RFID', $json['result']['confirmedBy']);
        $this->assertSame($winner->name, $json['result']['participantName']);
        $this->assertSame('Oven', $json['result']['prizeProductName']);
        $this->assertSame($user->name, $json['result']['drawnBy']);
        $this->assertSame(1, $json['result']['drawOrder']);
        $this->assertSame(PrizeStatus::AwaitingConfirmation->value, $json['prize']['status']);
        $this->assertTrue($json['event']['settings']['eligibilityLocked']);
        $this->assertSame((int) $json['result']['id'], StageState::first()->pending_result_id);
    }

    public function test_rejects_taken_slot_full_quota_and_empty_pool(): void
    {
        $this->signIn();
        $event = $this->activeEvent();
        $prize = $this->prize($event, 1);

        $this->draw($event->id, $prize->id, 0)->assertStatus(422)
            ->assertJsonPath('errors.form.0', 'Tidak ada peserta yang memenuhi syarat untuk diundi.');

        $this->attendees($event, 3);
        $this->draw($event->id, $prize->id, 0)->assertOk();

        $this->draw($event->id, $prize->id, 0)->assertStatus(422)
            ->assertJsonPath('errors.form.0', 'Slot kartu #1 sudah memiliki pemenang aktif.');
        $this->draw($event->id, $prize->id, 1)->assertStatus(422)
            ->assertJsonPath('errors.form.0', 'Kuota hadiah telah terpenuhi.');
    }

    public function test_simulation_and_official_pools_are_separate(): void
    {
        $this->signIn();
        $event = $this->activeEvent();
        $prize = $this->prize($event, 1);
        $official = $this->attendees($event, 1)->first();
        $simulated = Participant::factory()->attended()->create(['event_id' => $event->id, 'is_simulation' => true]);

        $sim = $this->draw($event->id, $prize->id, 0, 'SIMULATION')->assertOk();
        $this->assertSame((string) $simulated->id, $sim->json('result.participantId'));
        $this->assertSame('SIMULATION', $sim->json('result.mode'));

        $off = $this->draw($event->id, $prize->id, 0, 'OFFICIAL')->assertOk();
        $this->assertSame((string) $official->id, $off->json('result.participantId'));
        $this->assertSame(PrizeStatus::AwaitingConfirmation->value, $off->json('prize.status'));
    }

    public function test_disqualified_person_is_not_drawn_again_but_cancelled_one_is(): void
    {
        $user = $this->signIn();
        $event = $this->activeEvent();
        $prize = $this->prize($event, 1);
        $only = $this->attendees($event, 1)->first();

        $first = $this->draw($event->id, $prize->id, 0)->json('result.id');
        $this->postJson("/live/draw-results/{$first}/disqualify", ['reason' => 'Tidak hadir'])->assertOk();

        $this->draw($event->id, $prize->id, 0)->assertStatus(422)
            ->assertJsonPath('errors.form.0', 'Tidak ada peserta yang memenuhi syarat untuk diundi.');

        DrawResult::query()->update(['status' => DrawResultStatus::CancelledReturned->value]);
        $again = $this->draw($event->id, $prize->id, 0)->assertOk();
        $this->assertSame((string) $only->id, $again->json('result.participantId'));
        $this->assertSame((string) $first, $again->json('result.replacesResultId'));
    }

    public function test_database_blocks_double_winner_and_double_slot_even_without_the_service(): void
    {
        $this->signIn();
        $event = $this->activeEvent();
        $prize = $this->prize($event, 5);
        [$a, $b] = $this->attendees($event, 2)->all();
        $this->draw($event->id, $prize->id, 0)->assertOk();
        $existing = DrawResult::first();

        $row = fn (int $participantId, int $slot): array => [
            ...collect($existing->getAttributes())->except(['id', 'active_slot_key', 'active_participant_key'])->all(),
            'participant_id' => $participantId, 'slot_index' => $slot,
        ];

        // same slot, other person
        $this->expectException(UniqueConstraintViolationException::class);
        DB::table('draw_results')->insert($row($existing->participant_id === $a->id ? $b->id : $a->id, 0));
    }

    public function test_database_blocks_same_participant_twice(): void
    {
        $this->signIn();
        $event = $this->activeEvent();
        $prize = $this->prize($event, 5);
        $this->attendees($event, 2);
        $this->draw($event->id, $prize->id, 0)->assertOk();
        $existing = DrawResult::first();

        $this->expectException(UniqueConstraintViolationException::class);
        DB::table('draw_results')->insert([
            ...collect($existing->getAttributes())->except(['id', 'active_slot_key', 'active_participant_key'])->all(),
            'slot_index' => 3, // free slot, same person
        ]);
    }

    public function test_official_reset_clears_results_and_unlocks_event(): void
    {
        $this->signIn();
        $event = $this->activeEvent();
        $prize = $this->prize($event, 1);
        $this->attendees($event, 1);
        $this->draw($event->id, $prize->id, 0)->assertOk();

        $this->postJson("/live/events/{$event->id}/draws/reset", ['reason' => 'Gladi selesai'])->assertOk();

        $this->assertSame(0, DrawResult::query()->forMode(DrawMode::Official)->count());
        $this->assertSame(PrizeStatus::NotStarted, $prize->refresh()->status);
        $this->assertFalse($event->refresh()->settings['eligibilityLocked']);
    }

    public function test_draw_needs_permission_and_login(): void
    {
        $event = $this->activeEvent();
        $prize = $this->prize($event);

        $this->postJson("/live/events/{$event->id}/draws", ['prize_id' => $prize->id, 'slot_index' => 0])->assertUnauthorized();

        $this->signIn(UserRole::OperatorAttendance);
        $this->postJson("/live/events/{$event->id}/draws", ['prize_id' => $prize->id, 'slot_index' => 0])->assertForbidden();
    }
}
