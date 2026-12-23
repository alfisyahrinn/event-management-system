<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** The attendance desk role sees only "Peserta" and "Absensi RFID", and never learns who won. */
class AttendanceOnlyRoleTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
    }

    private function eventWithAWinner(): int
    {
        $this->signIn();
        $event = $this->activeEvent();
        $prize = $this->prize($event, 1);
        $this->attendees($event, 3);
        $this->postJson("/live/events/{$event->id}/draws", ['prize_id' => $prize->id, 'slot_index' => 0])->assertOk();

        return $event->id;
    }

    public function test_login_goes_to_the_scan_desk_and_draw_pages_are_forbidden(): void
    {
        $user = User::factory()->create(['role' => UserRole::OperatorAttendance, 'username' => 'gate', 'password' => 'rahasia123']);
        $this->post('/login', ['username' => 'gate', 'password' => 'rahasia123'])->assertRedirect('/attendance');
        $this->assertSame('/attendance', $user->homePath());

        foreach (['/dashboard', '/prizes', '/lucky-draw/control', '/lucky-draw/history', '/lucky-draw/simulation', '/winners', '/reports'] as $url) {
            $this->get($url)->assertForbidden();
        }
        $this->get('/participants')->assertOk();
        $this->get('/attendance')->assertOk();
    }

    public function test_the_page_data_carries_no_draw_results_and_the_menu_flag_is_off(): void
    {
        $eventId = $this->eventWithAWinner();
        $this->signIn(UserRole::OperatorAttendance);

        $pim = $this->get('/participants')->assertOk()->inertiaProps('pim');

        $this->assertSame([], $pim['drawResults']);
        $this->assertSame([], $pim['simulationResults']);
        $this->assertFalse($pim['permissions']['viewDrawData']);
        $this->assertTrue($pim['permissions']['manageAttendance']);

        $this->get("/stage/{$eventId}")->assertForbidden();
        $this->getJson("/live/events/{$eventId}/stage-state")->assertForbidden();
        $this->getJson("/live/events/{$eventId}/sequence?since=0")->assertOk()->assertJsonMissingPath('stage');
        $this->getJson("/live/events/{$eventId}/last-scan")->assertOk();
        $this->assertSame([], $this->get("/attendance-display/{$eventId}")->assertOk()->inertiaProps('pim')['drawResults']);
    }

    public function test_other_roles_keep_draw_access_and_the_monitor_never_gets_results(): void
    {
        $eventId = $this->eventWithAWinner(); // signed in as super admin

        $this->get('/dashboard')->assertOk();
        $this->getJson("/live/events/{$eventId}/stage-state")->assertOk()->assertJsonCount(1, 'drawResults');
        $this->assertSame([], $this->get("/attendance-display/{$eventId}")->assertOk()->inertiaProps('pim')['drawResults']);

        foreach ([UserRole::AdminEvent, UserRole::OperatorLuckyDraw, UserRole::Viewer] as $role) {
            $this->signIn($role);
            $this->get('/dashboard')->assertOk();
            $this->assertSame('/dashboard', auth()->user()->homePath());
        }
    }
}
