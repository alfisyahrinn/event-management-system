<?php

namespace Database\Factories;

use App\Models\Event;
use App\Models\Prize;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Prize> */
class PrizeFactory extends Factory
{
    public function definition(): array
    {
        static $order = 0;

        return [
            'event_id' => Event::factory(),
            'tier_name' => 'Hadiah '.++$order,
            'product_name' => fake()->word(),
            'description' => 'Deskripsi',
            'quota' => 2,
            'sort_order' => $order,
            'card_theme' => 'ROYAL_BLUE',
            'animation_preset' => 'CINEMATIC',
            'draw_style' => 'REEL',
            'is_grand_prize' => false,
            'is_active' => true,
            'status' => 'BELUM_DIMULAI',
        ];
    }
}
