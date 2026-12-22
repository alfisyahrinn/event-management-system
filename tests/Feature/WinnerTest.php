<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\DrawResult;
use App\Models\StageState;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class WinnerTest extends TestCase
{
    use RefreshDatabase;

    /** Draws $slots slots of a fresh prize with the given quota; returns [event, prize, [resultIds]]. */
    private function drawn(int $quota, int $slots): array
    {
        $event = $this->activeEvent();
        $prize = $this->prize($event, $quota);
        $this->attendees($event, 5);
        $ids = [];
        foreach (range(0, $slots - 1) as $slot) {
            $ids[] = $this->postJson("/live/events/{$event->id}/draws", ['prize_id' => $prize->id, 'slot_index' => $slot])
                ->assertOk()->json('result.id');
        }

        return [$event, $prize, $ids];
    }

    public function test_confirm_recomputes_prize_status(): void
    {
        $user = $this->signIn();
        [, $prize, [$a, $b]] = $this->drawn(2, 2);
        DrawResult::query()->update(['status' => 'PENDING']);

        $this->postJson("/live/draw-results/{$a}/confirm")->assertOk()
            ->assertJsonPath('result.status', 'CONFIRMED')
            ->assertJsonPath('prize.status', 'MENUNGGU_KONFIRMASI'); // 1 confirmed, 2 active, quota 2
        $this->assertSame($user->name, DrawResult::find($a)->confirmed_by);

        $this->postJson("/live/draw-results/{$b}/confirm")->assertOk()->assertJsonPath('prize.status', 'SELESAI');
        $this->assertSame('SELESAI', $prize->refresh()->status->value);
    }

    public function test_confirm_with_open_slots_is_in_progress(): void
    {
        $this->signIn();
        [, , [$a]] = $this->drawn(3, 1);
        DrawResult::query()->update(['status' => 'PENDING']);

        $this->postJson("/live/draw-results/{$a}/confirm")->assertOk()->assertJsonPath('prize.status', 'SEDANG_BERLANGSUNG');
    }

    public function test_disqualify_frees_the_slot_and_resets_the_stage(): void
    {
        $this->signIn();
        [$event, $prize, [$a, $b]] = $this->drawn(2, 2);
        StageState::where('event_id', $event->id)->update(['active_prize_id' => $prize->id, 'revealed_slots' => [0, 1], 'phase' => 'REVEAL']);

        $this->postJson("/live/draw-results/{$a}/disqualify", ['reason' => 'Tidak hadir'])->assertOk()
            ->assertJsonPath('result.status', 'DISQUALIFIED')
            ->assertJsonPath('stageState.phase', 'IDLE')
            ->assertJsonPath('stageState.revealedSlotIndices', [1]);

        $result = DrawResult::find($a);
        $this->assertSame('Tidak hadir', $result->cancel_reason);
        $this->assertNull($result->active_slot_key);
        $this->postJson("/live/events/{$event->id}/draws", ['prize_id' => $prize->id, 'slot_index' => 0])->assertOk();
        $this->postJson("/live/draw-results/{$b}/disqualify", [])->assertStatus(422)->assertJsonPath('errors.reason.0', 'Alasan wajib diisi.');
    }

    public function test_cancel_return_frees_slot_and_resets_stage(): void
    {
        $this->signIn();
        [$event, $prize, [$a]] = $this->drawn(1, 1);
        StageState::where('event_id', $event->id)->update(['active_prize_id' => $prize->id, 'revealed_slots' => [0], 'phase' => 'REVEAL']);

        $this->postJson("/live/draw-results/{$a}/cancel", ['reason' => 'Salah orang'])->assertOk()
            ->assertJsonPath('result.status', 'CANCELLED_RETURNED')
            ->assertJsonPath('stageState.phase', 'IDLE')
            ->assertJsonPath('stageState.revealedSlotIndices', []);
        $this->assertNull(StageState::first()->active_slot_index);
        $this->assertNull(DrawResult::find($a)->active_slot_key);
    }

    public function test_claim_status_sets_claimed_at_only_for_handed_over(): void
    {
        $this->signIn();
        [, , [$a]] = $this->drawn(1, 1);

        $this->patchJson("/live/draw-results/{$a}/claim", ['claim_status' => 'DITUNDA', 'claim_note' => 'Besok'])->assertOk();
        $this->assertNull(DrawResult::find($a)->claimed_at);
        $this->assertSame('Besok', DrawResult::find($a)->claim_note);

        $this->patchJson("/live/draw-results/{$a}/claim", ['claim_status' => 'SUDAH_DIAMBIL'])->assertOk();
        $this->assertNotNull(DrawResult::find($a)->claimed_at);
        $this->assertSame('Besok', DrawResult::find($a)->claim_note);

        DrawResult::whereKey($a)->update(['claimed_at' => null]);
        $this->patchJson("/live/draw-results/{$a}/claim", ['claim_status' => 'DIWAKILKAN'])->assertOk();
        $this->assertNotNull(DrawResult::find($a)->claimed_at);

        $this->patchJson("/live/draw-results/{$a}/claim", ['claim_status' => 'NGAWUR'])->assertStatus(422);
    }

    public function test_cancel_needs_cancel_confirmed_winner_permission(): void
    {
        $super = $this->signIn(UserRole::SuperAdmin);
        [, , [$a]] = $this->drawn(1, 1);

        $this->actingAs(User::factory()->role(UserRole::AdminEvent)->create());
        $this->postJson("/live/draw-results/{$a}/cancel", ['reason' => 'x'])->assertForbidden();
        $this->assertSame('CONFIRMED', DrawResult::find($a)->status->value);

        $this->actingAs($super);
        $this->postJson("/live/draw-results/{$a}/cancel", ['reason' => 'x'])->assertOk();
    }
}
