<?php

namespace Tests\Feature;

use App\Models\AttendanceRecord;
use App\Models\Event;
use App\Models\Participant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class SnapshotTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
    }

    private function queryCount(string $url): int
    {
        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->get($url)->assertOk();
        $count = count(DB::getQueryLog());
        DB::disableQueryLog();

        return $count;
    }

    private function checkIn(Event $event, Participant $p): void
    {
        AttendanceRecord::forceCreate([
            'event_id' => $event->id, 'participant_id' => $p->id, 'checked_in_at' => now(),
            'desk_name' => 'Meja A', 'operator_name' => 'Siti', 'hat_eligible' => true,
        ]);
    }

    public function test_pim_prop_has_exactly_the_expected_keys(): void
    {
        $this->signIn();
        $this->activeEvent();

        $pim = $this->get('/dashboard')->assertOk()->inertiaProps('pim');

        $expected = [
            'version', 'events', 'activeEventId', 'participants', 'simulationParticipants', 'prizes', 'drawResults',
            'simulationResults', 'attendanceRecords', 'lastScan', 'activeDrawMode', 'stageState', 'connectedStages', 'lastSyncedAt',
            'currentUser', 'users', 'stageTokens', 'activityLogs', 'permissions',
            'dataVersion', // added later for polling screens (see Doorbell::dataVersion)
        ];
        $actual = array_keys($pim);
        sort($expected);
        sort($actual);
        $this->assertSame($expected, $actual);
    }

    public function test_query_count_does_not_grow_with_data(): void
    {
        $this->signIn();
        $event = $this->activeEvent();
        $prize = $this->prize($event, 10);
        $first = $this->attendees($event, 5);
        $this->checkIn($event, $first->first()); // the attendance eager load only runs when there are records

        $small = $this->queryCount('/dashboard');

        Participant::factory()->count(130)->create(['event_id' => $event->id]);
        foreach ($this->attendees($event, 19) as $p) {
            $this->checkIn($event, $p);
        }
        foreach (range(0, 9) as $slot) {
            $this->postJson("/live/events/{$event->id}/draws", ['prize_id' => $prize->id, 'slot_index' => $slot])->assertOk();
        }

        $big = $this->queryCount('/dashboard');
        $pim = $this->get('/dashboard')->inertiaProps('pim');
        $this->assertCount(154, $pim['participants']);
        $this->assertCount(20, $pim['attendanceRecords']);
        $this->assertCount(10, $pim['drawResults']);
        $this->assertSame($small, $big);
    }
}
