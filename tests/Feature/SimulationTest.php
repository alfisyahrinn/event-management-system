<?php

namespace Tests\Feature;

use App\Enums\DrawMode;
use App\Enums\UserRole;
use App\Models\DrawResult;
use App\Models\Participant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SimulationTest extends TestCase
{
    use RefreshDatabase;

    private function simulated(int $eventId): int
    {
        return Participant::where('event_id', $eventId)->where('is_simulation', true)->count();
    }

    public function test_generate_pool_clamps_to_50_and_1000(): void
    {
        $this->signIn();
        $event = $this->activeEvent();

        $this->postJson("/live/events/{$event->id}/simulation/generate", ['count' => 10])->assertOk()->assertJsonPath('count', 50);
        $this->assertSame(50, $this->simulated($event->id));

        $this->postJson("/live/events/{$event->id}/simulation/generate", ['count' => 5000])->assertOk()->assertJsonPath('count', 1000);
        $this->assertSame(1000, $this->simulated($event->id));

        $this->postJson("/live/events/{$event->id}/simulation/generate", ['count' => 120])->assertOk()->assertJsonPath('count', 120);
        $this->assertSame(120, $this->simulated($event->id));
        $this->assertStringStartsWith('901', Participant::where('is_simulation', true)->value('badge'));
    }

    public function test_generate_replaces_old_pool_and_its_results_but_not_official_data(): void
    {
        $this->signIn();
        $event = $this->activeEvent();
        $prize = $this->prize($event, 2);
        $official = $this->attendees($event, 1)->first();
        $this->postJson("/live/events/{$event->id}/draws", ['prize_id' => $prize->id, 'slot_index' => 0])->assertOk();

        $this->postJson("/live/events/{$event->id}/simulation/generate", ['count' => 50])->assertOk();
        $this->postJson("/live/events/{$event->id}/draws", ['prize_id' => $prize->id, 'slot_index' => 0, 'mode' => 'SIMULATION'])->assertOk();
        $oldIds = Participant::where('is_simulation', true)->pluck('id');
        $this->assertSame(1, DrawResult::forMode(DrawMode::Simulation)->count());

        $this->postJson("/live/events/{$event->id}/simulation/generate", ['count' => 60])->assertOk();

        $this->assertSame(0, DrawResult::forMode(DrawMode::Simulation)->count());
        $this->assertSame(60, $this->simulated($event->id));
        $this->assertSame(0, Participant::whereIn('id', $oldIds)->count());
        $this->assertSame(1, DrawResult::forMode(DrawMode::Official)->count());
        $this->assertSame(1, Participant::where('is_simulation', false)->count());
        $this->assertModelExists($official);
    }

    public function test_reset_only_deletes_simulation_results(): void
    {
        $this->signIn();
        $event = $this->activeEvent();
        $prize = $this->prize($event, 2);
        $this->attendees($event, 1);
        $this->postJson("/live/events/{$event->id}/simulation/generate", ['count' => 50])->assertOk();
        $this->postJson("/live/events/{$event->id}/draws", ['prize_id' => $prize->id, 'slot_index' => 0])->assertOk();
        $this->postJson("/live/events/{$event->id}/draws", ['prize_id' => $prize->id, 'slot_index' => 0, 'mode' => 'SIMULATION'])->assertOk();

        $this->postJson("/live/events/{$event->id}/simulation/reset")->assertOk();

        $this->assertSame(0, DrawResult::forMode(DrawMode::Simulation)->count());
        $this->assertSame(1, DrawResult::forMode(DrawMode::Official)->count());
        $this->assertSame(50, $this->simulated($event->id), 'the fake pool itself stays');
    }

    public function test_simulation_needs_run_draw_permission(): void
    {
        $event = $this->activeEvent();
        $this->signIn(UserRole::Viewer);

        $this->postJson("/live/events/{$event->id}/simulation/generate", ['count' => 50])->assertForbidden();
    }
}
