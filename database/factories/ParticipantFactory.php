<?php

namespace Database\Factories;

use App\Models\Event;
use App\Models\Participant;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Participant> */
class ParticipantFactory extends Factory
{
    public function definition(): array
    {
        static $n = 0;
        $n++;

        return [
            'event_id' => Event::factory(),
            'is_simulation' => false,
            'no' => $n,
            'name' => fake()->name(),
            'badge' => str_pad((string) $n, 6, '0', STR_PAD_LEFT),
            'unit_kerja' => 'Produksi',
            'card_number' => '00091'.(10000 + $n),
            'category' => 'TKO',
            'is_active' => true,
            'attended_at' => null,
        ];
    }

    public function attended(): static
    {
        return $this->state(['attended_at' => now()]);
    }
}
