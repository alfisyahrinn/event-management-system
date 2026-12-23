<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\AttendanceRecord;
use App\Models\Event;
use App\Models\Participant;
use App\Services\AttendanceService;
use App\Services\Doorbell;
use Illuminate\Foundation\Testing\RefreshDatabase;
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
}
