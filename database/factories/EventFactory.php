<?php

namespace Database\Factories;

use App\Models\Event;
use App\Support\EventSettings;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Event> */
class EventFactory extends Factory
{
    public function definition(): array
    {
        return [
            'name' => 'Acara '.fake()->unique()->word(),
            'subtitle' => 'Subjudul',
            'lucky_draw_title' => 'LUCKY DRAW',
            'description' => 'Deskripsi acara',
            'date' => '2026-12-28',
            'start_time' => '08:00',
            'end_time' => '17:00',
            'location' => 'Aula PT PIM',
            'year' => 2026,
            'status' => 'BERLANGSUNG',
            'is_active' => false,
            'config_locked' => false,
            'settings' => EventSettings::defaults(),
        ];
    }

    public function active(): static
    {
        return $this->state(['is_active' => true]);
    }
}
