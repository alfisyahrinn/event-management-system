<?php

namespace Database\Seeders;

use App\Enums\EventStatus;
use App\Models\Event;
use App\Services\PrizeImportService;
use App\Services\StageService;
use App\Support\EventSettings;
use Illuminate\Database\Seeder;

class EventSeeder extends Seeder
{
    public function run(PrizeImportService $prizes, StageService $stage): void
    {
        if (Event::query()->exists()) {
            return;
        }

        $akhirTahun = Event::create([
            'name' => 'Acara Akhir Tahun 2026',
            'subtitle' => 'Pengantongan Terakhir & Employee Appreciation',
            'lucky_draw_title' => 'LUCKY DRAW',
            'description' => 'Rangkaian perayaan akhir tahun, penghargaan karyawan, Lucky Draw, dan Grand Door Prize PT Pupuk Iskandar Muda.',
            'date' => '2026-12-28',
            'start_time' => '08:00',
            'end_time' => '17:00',
            'location' => 'Gedung Serba Guna PT PIM, Krueng Geukueh, Aceh Utara',
            'year' => 2026,
            'status' => EventStatus::Ongoing->value,
            'is_active' => true,
            'config_locked' => false,
            'settings' => EventSettings::defaults(),
        ]);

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
            'is_active' => false,
            'config_locked' => false,
            'settings' => EventSettings::defaults(),
        ]);

        // Only the prize list is carried over from the old system (participants were demo data).
        $prizes->import($akhirTahun, $prizes->readFile(database_path('data/akhir_tahun_2026_prizes.json')));

        $stage->ensureFor($akhirTahun);
        $stage->ensureFor($townHall);
    }
}
