<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\AttendanceRecord;
use App\Models\Event;
use App\Models\Participant;
use App\Models\Prize;
use App\Models\StageState;
use App\Services\StageService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class EventTest extends TestCase
{
    use RefreshDatabase;

    private function payload(array $override = []): array
    {
        return [
            'name' => 'Gathering 2027', 'lucky_draw_title' => 'LUCKY DRAW', 'date' => '2027-01-10', 'start_time' => '08:00',
            'end_time' => '16:00', 'year' => 2027, 'status' => 'PERSIAPAN', ...$override,
        ];
    }

    public function test_create_gives_default_prizes_stage_state_and_is_not_active(): void
    {
        $this->signIn();
        $this->activeEvent();

        $this->post('/events', $this->payload())->assertSessionHas('toast.title', 'Acara berhasil dibuat');

        $event = Event::where('name', 'Gathering 2027')->firstOrFail();
        $this->assertFalse($event->is_active);
        $this->assertCount(7, $event->prizes);
        $this->assertSame(range(1, 7), $event->prizes->pluck('sort_order')->all());
        $this->assertSame(['BELUM_DIMULAI'], $event->prizes->pluck('status')->map->value->unique()->all());
        $this->assertSame($event->prizes->first()->id, StageState::where('event_id', $event->id)->value('active_prize_id'));
        $this->assertArrayHasKey('eligibilityLocked', $event->settings);
    }

    public function test_activate_keeps_exactly_one_active_event_and_resets_stage(): void
    {
        $this->signIn();
        $old = $this->activeEvent();
        $other = Event::factory()->create();
        $first = $this->prize($other);
        $second = $this->prize($other);
        $stage = app(StageService::class)->ensureFor($other);
        $stage->update(['active_prize_id' => $second->id, 'revealed_slots' => [0, 1], 'phase' => 'REVEAL']);

        $this->post("/events/{$other->id}/activate")->assertSessionHas('toast.title', 'Acara aktif diperbarui');

        $this->assertSame([$other->id], Event::where('is_active', true)->pluck('id')->all());
        $this->assertFalse($old->refresh()->is_active);
        $stage->refresh();
        $this->assertSame($first->id, $stage->active_prize_id);
        $this->assertSame([], $stage->revealed_slots);
        $this->assertSame('IDLE', $stage->phase->value);
    }

    public function test_duplicate_copies_prizes_and_settings_but_not_participants(): void
    {
        $this->signIn();
        $source = $this->activeEvent();
        $source->update(['settings' => [...$source->settings, 'eligibilityLocked' => true]]);
        $this->prize($source, 3, ['status' => 'SELESAI']);
        $this->prize($source, 1);
        $this->attendees($source, 3);

        $this->post("/events/{$source->id}/duplicate")->assertSessionHas('toast.title', 'Konfigurasi acara berhasil diduplikasi');

        $copy = Event::where('name', "{$source->name} (Salinan)")->firstOrFail();
        $this->assertFalse($copy->is_active);
        $this->assertSame('DRAFT', $copy->status->value);
        $this->assertSame($source->refresh()->settings, $copy->settings);
        $this->assertSame([3, 1], $copy->prizes->pluck('quota')->all());
        $this->assertSame(['BELUM_DIMULAI'], $copy->prizes->pluck('status')->map->value->unique()->all());
        $this->assertSame(0, Participant::where('event_id', $copy->id)->count());
        $this->assertSame(3, Participant::where('event_id', $source->id)->count());
        $this->assertTrue(StageState::where('event_id', $copy->id)->exists());
    }

    public function test_update_with_empty_subtitle_and_location_stores_empty_strings(): void
    {
        $this->signIn();
        $this->activeEvent();
        $event = Event::factory()->create();

        $this->put("/events/{$event->id}", ['name' => 'Tanpa Subtitle', 'subtitle' => '', 'location' => ''])->assertSessionHasNoErrors();

        $this->assertSame('', $event->refresh()->subtitle);
        $this->assertSame('', $event->location);
    }

    public function test_update_can_lock_and_archive(): void
    {
        $this->signIn();
        $this->activeEvent();
        $event = Event::factory()->create();

        $this->put("/events/{$event->id}", ['config_locked' => true])->assertSessionHas('toast.title', 'Perubahan acara disimpan');
        $this->assertTrue($event->refresh()->config_locked);

        $this->put("/events/{$event->id}", ['config_locked' => false, 'status' => 'DIARSIPKAN', 'name' => 'Arsip']);
        $event->refresh();
        $this->assertFalse($event->config_locked);
        $this->assertSame('DIARSIPKAN', $event->status->value);
        $this->assertSame('Arsip', $event->name);

        $this->put("/events/{$event->id}", ['status' => 'BUKAN_STATUS'])->assertSessionHasErrors('status');
    }

    public function test_demo_data_adds_120_participants_attendance_and_door_prizes(): void
    {
        $this->signIn();
        $event = $this->activeEvent();

        $this->post("/events/{$event->id}/demo-data")->assertSessionHas('toast.title', 'Data dummy ditambahkan');

        $this->assertSame(120, Participant::where('event_id', $event->id)->count());
        $attended = Participant::where('event_id', $event->id)->whereNotNull('attended_at')->count();
        $this->assertGreaterThan(0, $attended);
        $this->assertSame($attended, AttendanceRecord::where('event_id', $event->id)->count());
        $this->assertSame(5, Prize::where('event_id', $event->id)->count());
    }

    public function test_demo_data_keeps_existing_prizes(): void
    {
        $this->signIn();
        $event = $this->activeEvent();
        $this->prize($event);

        $this->post("/events/{$event->id}/demo-data")->assertSessionHasNoErrors();

        $this->assertSame(1, Prize::where('event_id', $event->id)->count());
    }

    public function test_demo_data_is_rejected_when_participants_exist(): void
    {
        $this->signIn();
        $event = $this->activeEvent();
        Participant::factory()->create(['event_id' => $event->id]);

        $this->post("/events/{$event->id}/demo-data")->assertSessionHasErrors(['form' => 'Acara ini sudah memiliki peserta.']);
        $this->assertSame(1, Participant::count());
    }

    public function test_only_roles_with_manage_events_can_create(): void
    {
        $this->signIn(UserRole::Viewer);
        $this->post('/events', $this->payload())->assertForbidden();
    }
}
