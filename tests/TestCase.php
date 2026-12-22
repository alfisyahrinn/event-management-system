<?php

namespace Tests;

use App\Enums\UserRole;
use App\Models\Event;
use App\Models\Participant;
use App\Models\Prize;
use App\Models\User;
use App\Services\StageService;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    protected function signIn(UserRole $role = UserRole::SuperAdmin): User
    {
        $user = User::factory()->role($role)->create();
        $this->actingAs($user);

        return $user;
    }

    /** An active event with its stage state, ready for tests. */
    protected function activeEvent(): Event
    {
        $event = Event::factory()->active()->create();
        app(StageService::class)->ensureFor($event);

        return $event;
    }

    protected function prize(Event $event, int $quota = 2, array $attributes = []): Prize
    {
        return Prize::factory()->create(['event_id' => $event->id, 'quota' => $quota, ...$attributes]);
    }

    /** @return \Illuminate\Database\Eloquent\Collection<int, Participant> */
    protected function attendees(Event $event, int $count): \Illuminate\Database\Eloquent\Collection
    {
        return Participant::factory()->count($count)->attended()->create(['event_id' => $event->id]);
    }
}
