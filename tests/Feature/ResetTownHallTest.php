<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\Event;
use App\Models\Participant;
use App\Models\Prize;
use App\Models\StageToken;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ResetTownHallTest extends TestCase
{
    use RefreshDatabase;

    public function test_reset_leaves_only_the_town_hall_event_with_real_data_and_keeps_accounts(): void
    {
        $user = $this->signIn();
        $other = $this->activeEvent();
        $this->prize($other, 3);
        $this->attendees($other, 5);

        $this->artisan('pim:reset-town-hall', ['--force' => true])->assertSuccessful();

        $this->assertSame(1, Event::count());
        $event = Event::firstOrFail();
        $this->assertSame('Town Hall Meeting 2027', $event->name);
        $this->assertTrue($event->is_active);
        $this->assertSame(12, Prize::where('event_id', $event->id)->count());
        $this->assertSame(39, (int) Prize::where('event_id', $event->id)->sum('quota'));
        $this->assertSame(1736, Participant::where('event_id', $event->id)->count());
        $this->assertSame(0, StageToken::count());
        $this->assertDatabaseHas('users', ['id' => $user->id]);
    }

    public function test_the_reset_button_endpoint_needs_super_admin_and_the_typed_word(): void
    {
        $other = $this->activeEvent();
        $this->signIn(UserRole::AdminEvent);
        $this->post('/events/reset-town-hall', ['confirm' => 'RESET'])->assertForbidden();

        $admin = $this->signIn();
        $this->post('/events/reset-town-hall', ['confirm' => 'reset'])->assertSessionHasErrors('confirm');
        $this->post('/events/reset-town-hall', [])->assertSessionHasErrors('confirm');
        $this->assertTrue(Event::whereKey($other->id)->exists(), 'nothing changes without the exact word');

        $this->post('/events/reset-town-hall', ['confirm' => 'RESET'])->assertSessionHas('toast.title', 'Data direset');

        $this->assertSame(['Town Hall Meeting 2027'], Event::pluck('name')->all());
        $this->assertSame(1736, Participant::count());
        $this->assertDatabaseHas('users', ['id' => $admin->id]);
        $this->assertDatabaseHas('activity_logs', ['action' => 'Reset Seluruh Data']);
    }

    public function test_answering_no_changes_nothing(): void
    {
        $this->signIn();
        $other = $this->activeEvent();

        $this->artisan('pim:reset-town-hall')->expectsConfirmation('Lanjutkan dan buat ulang hanya "Town Hall Meeting 2027"?', 'no')->assertSuccessful();

        $this->assertTrue(Event::whereKey($other->id)->exists());
    }

    public function test_seeded_participants_have_unique_badges_and_real_units(): void
    {
        $this->artisan('db:seed', ['--force' => true])->assertSuccessful();

        $this->assertSame(1736, Participant::count());
        $this->assertSame(Participant::count(), Participant::query()->distinct()->count('badge'));
        $this->assertSame('Departemen Teknologi Informasi PIM', Participant::where('name', 'Nazar Iskandar Fajri')->value('unit_kerja'));
        $this->assertSame('5122023', Participant::where('name', 'Nazar Iskandar Fajri')->value('badge'));
        $this->assertSame(0, Participant::where('unit_kerja', 'like', 'Dept.%')->count());
    }
}
