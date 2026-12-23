<?php

namespace Database\Seeders;

use App\Enums\EventStatus;
use App\Models\Event;
use App\Services\StageService;
use App\Support\EventSettings;
use Illuminate\Database\Seeder;

/** The real event: Town Hall Meeting 2027 (active). Its prizes and participants come from TownHallDataSeeder. */
class EventSeeder extends Seeder
{
    public function run(StageService $stage): void
    {
        if (Event::query()->exists()) {
            return;
        }

        $townHall = Event::create([
            'name' => 'Town Hall Meeting 2027',
            'subtitle' => 'Menyambut Tahun Baru dengan Semangat Kolaborasi',
            'lucky_draw_title' => 'DOOR PRIZE',
            'description' => 'Pertemuan tahunan jajaran manajemen dan seluruh karyawan PT Pupuk Iskandar Muda.',
            'date' => '2027-01-18',
            'start_time' => '09:00',
            'end_time' => '12:30',
            'location' => 'Auditorium Utama PT PIM',
            'year' => 2027,
            'status' => EventStatus::Preparation->value,
            'is_active' => true,
            'config_locked' => false,
            'settings' => EventSettings::defaults(),
        ]);

        $stage->ensureFor($townHall);
    }
}
