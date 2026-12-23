<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Events\StageChanged;
use App\Models\AttendanceRecord;
use App\Models\Event;
use App\Models\Participant;
use App\Services\AttendanceService;
use App\Services\Doorbell;
use App\Services\StageService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Defer\DeferredCallbackCollection;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

class AttendanceTest extends TestCase
{
    use RefreshDatabase;

    private function scan(int $eventId, ?string $card, ?string $desk = null)
    {
        return $this->postJson("/live/events/{$eventId}/attendance/scan", ['card_number' => $card, 'desk_name' => $desk]);
    }

    public function test_tko_card_checks_in_and_is_entitled_to_a_hat(): void
    {
        $user = $this->signIn(UserRole::OperatorAttendance);
        $event = $this->activeEvent();
        $p = Participant::factory()->create(['event_id' => $event->id, 'card_number' => '0009110001', 'category' => 'TKO']);

        $json = $this->scan($event->id, ' 0009110001 ', 'Meja A')->assertOk()->json();

        $this->assertSame('SUCCESS_TKO', $json['outcome']);
        $this->assertSame('BERHAK MENDAPATKAN TOPI', $json['message']);
        $this->assertTrue($json['participant']['attended']);
        $this->assertSame('Meja A', $json['record']['deskName']);
        $this->assertSame($user->name, $json['record']['operatorName']);
        $this->assertTrue($json['record']['hatEligible']);
        $this->assertNotNull($p->refresh()->attended_at);
    }

    public function test_card_is_found_even_when_a_leading_zero_is_missing_on_either_side(): void
    {
        $this->signIn(UserRole::OperatorAttendance);
        $event = $this->activeEvent();
        $lost = Participant::factory()->create(['event_id' => $event->id, 'card_number' => '491772648', 'category' => 'TKNO']);   // Excel dropped the 0
        $kept = Participant::factory()->create(['event_id' => $event->id, 'card_number' => '0551524564', 'category' => 'TKNO']);

        $this->scan($event->id, '0491772648')->assertOk()->assertJsonPath('outcome', 'SUCCESS_TKNO');   // reader sends the 0
        $this->scan($event->id, '551524564')->assertOk()->assertJsonPath('outcome', 'SUCCESS_TKNO');   // reader without it
        $this->assertNotNull($lost->refresh()->attended_at);
        $this->assertNotNull($kept->refresh()->attended_at);

        $this->scan($event->id, '0000000000')->assertOk()->assertJsonPath('outcome', 'NOT_FOUND');
    }

    public function test_every_scan_outcome_is_published_for_the_monitor_without_a_card_number(): void
    {
        $this->signIn(UserRole::OperatorAttendance);
        $event = $this->activeEvent();
        Participant::factory()->create(['event_id' => $event->id, 'card_number' => '123456789', 'name' => 'Alfi', 'category' => 'TKNO']);
        $last = fn () => Cache::get(AttendanceService::lastScanKey($event->id));

        $this->scan($event->id, '123456789');
        $this->assertSame('SUCCESS_TKNO', $last()['outcome']);

        $this->scan($event->id, '123456789');
        $this->assertSame('DUPLICATE', $last()['outcome']);
        $this->assertSame('Alfi', $last()['name']);

        $before = Doorbell::dataVersion($event->id);
        $this->scan($event->id, '999999999');
        $this->assertSame('NOT_FOUND', $last()['outcome']);
        $this->assertGreaterThan($before, Doorbell::dataVersion($event->id), 'screens must reload for a failed scan too');
        $this->assertStringNotContainsString('999999999', json_encode($last()));
    }

    public function test_a_check_in_can_be_deleted_until_the_person_has_been_drawn(): void
    {
        $this->signIn(UserRole::OperatorAttendance);
        $event = $this->activeEvent();
        $p = Participant::factory()->create(['event_id' => $event->id, 'card_number' => '777000111', 'category' => 'TKNO']);
        $this->scan($event->id, '777000111')->assertOk();
        $record = AttendanceRecord::query()->where('participant_id', $p->id)->firstOrFail();

        $this->deleteJson("/live/attendance/{$record->id}")->assertOk()->assertJsonPath('participant.attended', false);
        $this->assertNull($p->refresh()->attended_at);
        $this->assertDatabaseMissing('attendance_records', ['id' => $record->id]);

        $this->scan($event->id, '777000111')->assertOk()->assertJsonPath('outcome', 'SUCCESS_TKNO'); // can check in again
        $record = AttendanceRecord::query()->where('participant_id', $p->id)->firstOrFail();
        $prize = $this->prize($event, 1);
        $this->signIn();
        $this->postJson("/live/events/{$event->id}/draws", ['prize_id' => $prize->id, 'slot_index' => 0])->assertOk(); // p is the only eligible person

        $this->deleteJson("/live/attendance/{$record->id}")->assertStatus(422);
        $this->assertNotNull($p->refresh()->attended_at);
    }

    public function test_viewer_cannot_delete_a_check_in(): void
    {
        $event = $this->activeEvent();
        $p = Participant::factory()->attended()->create(['event_id' => $event->id]);
        $record = AttendanceRecord::query()->create(['event_id' => $event->id, 'participant_id' => $p->id, 'checked_in_at' => now(), 'desk_name' => 'A', 'operator_name' => 'x', 'hat_eligible' => false]);
        $this->signIn(UserRole::Viewer);

        $this->deleteJson("/live/attendance/{$record->id}")->assertForbidden();
    }

    public function test_last_scan_endpoint_gives_the_monitor_the_tap_without_a_card_number(): void
    {
        $this->signIn(UserRole::OperatorAttendance);
        $event = $this->activeEvent();
        Participant::factory()->create(['event_id' => $event->id, 'card_number' => '321654987', 'name' => 'Budi', 'category' => 'TKNO']);
        $this->scan($event->id, '321654987')->assertOk();

        $json = $this->getJson("/live/events/{$event->id}/last-scan")->assertOk()->json('lastScan');

        $this->assertSame('SUCCESS_TKNO', $json['outcome']);
        $this->assertSame('Budi', $json['name']);
        $this->assertStringNotContainsString('321654987', json_encode($json));
    }

    public function test_stage_bell_carries_only_the_stage_state(): void
    {
        $event = $this->activeEvent();
        $state = app(StageService::class)->ensureFor($event);
        \Illuminate\Support\Facades\Event::fake([StageChanged::class]);

        app(Doorbell::class)->stage($state);
        app(DeferredCallbackCollection::class)->invoke(); // the bell rings after the response

        \Illuminate\Support\Facades\Event::assertDispatched(StageChanged::class, function (StageChanged $e): bool {
            $payload = json_encode($e->broadcastWith());

            return isset($e->broadcastWith()['stage']['phase']) && ! str_contains($payload, 'name') && ! str_contains($payload, 'badge');
        });
    }

    public function test_tkno_card_gets_no_hat(): void
    {
        $this->signIn(UserRole::OperatorAttendance);
        $event = $this->activeEvent();
        Participant::factory()->create(['event_id' => $event->id, 'card_number' => '111', 'category' => 'TKNO']);

        $json = $this->scan($event->id, '111')->assertOk()->json();

        $this->assertSame('SUCCESS_TKNO', $json['outcome']);
        $this->assertSame('TIDAK MENDAPATKAN TOPI', $json['message']);
        $this->assertFalse($json['record']['hatEligible']);
        $this->assertSame('Pos Absensi', $json['record']['deskName']);
    }

    public function test_second_scan_is_a_duplicate_and_does_not_record_again(): void
    {
        $this->signIn(UserRole::OperatorAttendance);
        $event = $this->activeEvent();
        Participant::factory()->create(['event_id' => $event->id, 'card_number' => '222']);

        $this->scan($event->id, '222')->assertOk();
        $json = $this->scan($event->id, '222')->assertOk()->json();

        $this->assertSame('DUPLICATE', $json['outcome']);
        $this->assertSame('SUDAH MELAKUKAN ABSENSI', $json['message']);
        $this->assertSame(1, AttendanceRecord::count());
    }

    public function test_unknown_and_empty_cards_are_not_found(): void
    {
        $this->signIn(UserRole::OperatorAttendance);
        $event = $this->activeEvent();
        $other = Event::factory()->create();
        Participant::factory()->create(['event_id' => $other->id, 'card_number' => '333']);

        $this->assertSame('Kartu 999 tidak terdaftar pada acara aktif.', $this->scan($event->id, '999')->json('message'));
        $this->assertSame('NOT_FOUND', $this->scan($event->id, '333')->json('outcome'), 'cards of another event do not count');
        $this->assertSame('Kartu (kosong) tidak terdaftar pada acara aktif.', $this->scan($event->id, '')->json('message'));
        $this->assertSame(0, AttendanceRecord::count());
    }

    public function test_two_desks_scanning_the_same_card_record_only_one_check_in(): void
    {
        $operator = $this->signIn(UserRole::OperatorAttendance);
        $event = $this->activeEvent();
        Participant::factory()->create(['event_id' => $event->id, 'card_number' => '444']);
        $service = app(AttendanceService::class);

        $first = $service->scan($event, '444', 'Meja A', $operator);
        $second = $service->scan($event, '444', 'Meja B', $operator);

        $this->assertTrue($first->isSuccess());
        $this->assertSame('DUPLICATE', $second->outcome);
        $this->assertSame(1, AttendanceRecord::count());
    }

    public function test_hat_is_handed_over_once_and_only_to_tko(): void
    {
        $this->signIn();
        $event = $this->activeEvent();
        $tko = Participant::factory()->create(['event_id' => $event->id, 'card_number' => '555', 'category' => 'TKO']);
        $tkno = Participant::factory()->create(['event_id' => $event->id, 'card_number' => '556', 'category' => 'TKNO']);
        $this->scan($event->id, '555');
        $this->scan($event->id, '556');

        $this->postJson("/live/participants/{$tko->id}/hat")->assertOk()->assertJsonPath('record.hatDistributed', true);
        $this->postJson("/live/participants/{$tko->id}/hat")->assertOk();
        $this->postJson("/live/participants/{$tkno->id}/hat")->assertStatus(422);
        $this->assertSame(1, AttendanceRecord::query()->whereNotNull('hat_distributed_at')->count());

        // clicking again takes the mark back
        $this->postJson("/live/participants/{$tko->id}/hat", ['distributed' => false])->assertOk()->assertJsonPath('record.hatDistributed', false);
        $this->assertSame(0, AttendanceRecord::query()->whereNotNull('hat_distributed_at')->count());
    }

    public function test_hat_requires_check_in_first(): void
    {
        $this->signIn();
        $event = $this->activeEvent();
        $p = Participant::factory()->create(['event_id' => $event->id]);

        $this->postJson("/live/participants/{$p->id}/hat")->assertStatus(422)
            ->assertJsonPath('errors.form.0', 'Peserta belum melakukan absensi.');
    }

    public function test_only_attendance_staff_can_scan(): void
    {
        $event = $this->activeEvent();
        $this->scan($event->id, '1')->assertUnauthorized();

        $this->signIn(UserRole::Viewer);
        $this->scan($event->id, '1')->assertForbidden();
    }

    public function test_a_tkno_on_the_lucky_draw_list_becomes_eligible_by_checking_in_the_others_do_not(): void
    {
        $this->signIn();
        $event = $this->activeEvent();
        $listed = Participant::factory()->create(['event_id' => $event->id, 'card_number' => '701', 'category' => 'TKNO', 'badge' => 'IMR13609', 'is_active' => false]);
        $other = Participant::factory()->create(['event_id' => $event->id, 'card_number' => '702', 'category' => 'TKNO', 'badge' => 'IMR00000', 'is_active' => false]);
        $magang = Participant::factory()->create(['event_id' => $event->id, 'card_number' => '703', 'category' => 'MAGANG', 'is_active' => false]);

        foreach (['701', '702', '703'] as $card) {
            $this->scan($event->id, $card);
        }

        $this->assertTrue($listed->fresh()->is_active);
        $this->assertFalse($other->fresh()->is_active);
        $this->assertFalse($magang->fresh()->is_active);
    }
}
