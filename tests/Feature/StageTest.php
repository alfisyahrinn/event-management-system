<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\StageHeartbeat;
use App\Models\StageState;
use App\Services\StageTokenService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class StageTest extends TestCase
{
    use RefreshDatabase;

    public function test_patch_applies_changes_and_bumps_sequence(): void
    {
        $this->signIn();
        $event = $this->activeEvent();
        $before = StageState::first()->sequence;

        $this->postJson("/live/events/{$event->id}/stage", [
            'view_mode' => 'DRAWING', 'phase' => 'SELECTION', 'active_slot_index' => 2,
            'revealed_slot_indices' => [0, 1], 'auto_running' => true, 'label' => 'Mulai',
        ])->assertOk()
            ->assertJsonPath('stageState.viewMode', 'DRAWING')
            ->assertJsonPath('stageState.phase', 'SELECTION')
            ->assertJsonPath('stageState.revealedSlotIndices', [0, 1])
            ->assertJsonPath('stageState.lastCommandLabel', 'Mulai')
            ->assertJsonPath('stageState.sequence', $before + 1);

        $state = StageState::first();
        $this->assertSame(2, $state->active_slot_index);
        $this->assertTrue($state->auto_running);

        $this->postJson("/live/events/{$event->id}/stage", ['paused' => true]);
        $this->assertSame($before + 2, $state->refresh()->sequence);
    }

    public function test_select_prize_reveals_active_slots_of_that_prize(): void
    {
        $this->signIn();
        $event = $this->activeEvent();
        $prize = $this->prize($event, 3);
        $this->attendees($event, 4);
        foreach ([0, 2] as $slot) {
            $this->postJson("/live/events/{$event->id}/draws", ['prize_id' => $prize->id, 'slot_index' => $slot])->assertOk();
        }
        StageState::query()->update(['phase' => 'REVEAL', 'blank_screen' => true, 'paused' => true]);

        $this->postJson("/live/events/{$event->id}/stage/prize", ['prize_id' => $prize->id])->assertOk()
            ->assertJsonPath('stageState.activePrizeId', (string) $prize->id)
            ->assertJsonPath('stageState.viewMode', 'CARDS_READY')
            ->assertJsonPath('stageState.phase', 'IDLE')
            ->assertJsonPath('stageState.revealedSlotIndices', [0, 2])
            ->assertJsonPath('stageState.blankScreen', false)
            ->assertJsonPath('stageState.paused', false);
    }

    public function test_view_mode_blank_sets_blank_screen_and_cards_ready_enters(): void
    {
        $this->signIn();
        $event = $this->activeEvent();

        $this->postJson("/live/events/{$event->id}/stage/view-mode", ['view_mode' => 'BLANK'])->assertOk()
            ->assertJsonPath('stageState.blankScreen', true)
            ->assertJsonPath('stageState.phase', 'IDLE');
        $this->postJson("/live/events/{$event->id}/stage/view-mode", ['view_mode' => 'CARDS_READY'])->assertOk()
            ->assertJsonPath('stageState.blankScreen', false)
            ->assertJsonPath('stageState.phase', 'ENTRANCE');
    }

    public function test_mode_switch_swaps_the_revealed_slots_to_that_pool(): void
    {
        $this->signIn();
        $event = $this->activeEvent();
        $prize = $this->prize($event, 1);
        StageState::query()->update(['active_prize_id' => $prize->id, 'revealed_slots' => [0], 'phase' => 'REVEAL']);

        $this->postJson("/live/events/{$event->id}/stage/mode", ['mode' => 'SIMULATION'])->assertOk()
            ->assertJsonPath('stageState.mode', 'SIMULATION')
            ->assertJsonPath('stageState.revealedSlotIndices', [])
            ->assertJsonPath('stageState.phase', 'IDLE');
        $this->postJson("/live/events/{$event->id}/stage/mode", ['mode' => 'OFFICIAL'])->assertOk()
            ->assertJsonPath('stageState.mode', 'OFFICIAL');
    }

    public function test_reveal_adds_slot_once_and_clears_pending(): void
    {
        $this->signIn();
        $event = $this->activeEvent();
        StageState::query()->update(['revealed_slots' => [1], 'pending_result_id' => null]);

        $this->postJson("/live/events/{$event->id}/stage/reveal", ['slot_index' => 3])->assertOk();
        $this->postJson("/live/events/{$event->id}/stage/reveal", ['slot_index' => 3])->assertOk()
            ->assertJsonPath('stageState.revealedSlotIndices', [1, 3])
            ->assertJsonPath('stageState.phase', 'REVEAL')
            ->assertJsonPath('stageState.activeSlotIndex', 3)
            ->assertJsonPath('stageState.pendingWinnerResultId', null);
    }

    public function test_bad_enum_values_are_rejected_without_changing_state(): void
    {
        $this->signIn();
        $event = $this->activeEvent();
        $sequence = StageState::first()->sequence;

        $this->postJson("/live/events/{$event->id}/stage", ['view_mode' => 'NOPE'])->assertStatus(422)->assertJsonValidationErrors('view_mode');
        $this->postJson("/live/events/{$event->id}/stage", ['phase' => 'NOPE'])->assertJsonValidationErrors('phase');
        $this->postJson("/live/events/{$event->id}/stage/view-mode", ['view_mode' => 'NOPE'])->assertJsonValidationErrors('view_mode');
        $this->postJson("/live/events/{$event->id}/stage/mode", ['mode' => 'NOPE'])->assertJsonValidationErrors('mode');
        $this->postJson("/live/events/{$event->id}/stage/reveal", ['slot_index' => -1])->assertJsonValidationErrors('slot_index');

        $this->assertSame($sequence, StageState::first()->sequence);
    }

    public function test_heartbeat_and_sequence_work_with_a_device_token(): void
    {
        $event = $this->activeEvent();
        ['plain' => $plain] = app(StageTokenService::class)->create($event, 'Layar 1');
        $headers = ['X-Stage-Token' => $plain];

        $this->postJson("/live/events/{$event->id}/heartbeat", ['tab_id' => 'tab-1', 'label' => 'Live Stage'], $headers)
            ->assertOk()->assertJson(['ok' => true]);
        $this->postJson("/live/events/{$event->id}/heartbeat", ['tab_id' => 'tab-1', 'label' => 'Live Stage'], $headers)->assertOk();
        $this->assertSame(1, StageHeartbeat::where('event_id', $event->id)->count());

        $this->getJson("/live/events/{$event->id}/sequence", $headers)->assertOk()
            ->assertJsonPath('sequence', StageState::first()->sequence);

        $this->postJson("/live/events/{$event->id}/heartbeat", ['tab_id' => 'tab-1', 'label' => 'x'])->assertForbidden();
        $this->getJson("/live/events/{$event->id}/sequence", ['X-Stage-Token' => 'salah'])->assertForbidden();
    }

    public function test_stage_commands_need_the_run_draw_permission(): void
    {
        $event = $this->activeEvent();
        $this->postJson("/live/events/{$event->id}/stage", ['paused' => true])->assertUnauthorized();

        $this->signIn(UserRole::Viewer);
        $this->postJson("/live/events/{$event->id}/stage", ['paused' => true])->assertForbidden();
    }
}
