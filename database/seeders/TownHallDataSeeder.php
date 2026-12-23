<?php

namespace Database\Seeders;

use App\Models\Event;
use App\Models\Participant;
use App\Services\PrizeImportService;
use Illuminate\Database\Seeder;

/**
 * Real data for "Town Hall Meeting 2027": the lucky draw rundown (12 prize categories, 39 units) and the employee list
 * (TKO, TKNO, Magang). Safe to run again: an event that already has prizes / participants is left alone.
 * Run on its own with: php artisan db:seed --class=TownHallDataSeeder
 */
class TownHallDataSeeder extends Seeder
{
    public function run(PrizeImportService $prizes): void
    {
        $event = Event::query()->where('name', 'Town Hall Meeting 2027')->first();

        if ($event === null) {
            $this->command?->warn('Acara "Town Hall Meeting 2027" tidak ditemukan, data dilewati.');

            return;
        }

        $created = $prizes->import($event, $prizes->readFile(database_path('data/town_hall_2027_prizes.json')));
        $this->command?->info($created > 0 ? "Hadiah: {$created} kategori diimpor." : 'Hadiah: acara sudah punya hadiah, dilewati.');

        if (Participant::query()->where('event_id', $event->id)->where('is_simulation', false)->exists()) {
            $this->command?->info('Peserta: acara sudah punya peserta, dilewati.');

            return;
        }

        $now = now();
        /** @var list<array<string, mixed>> $people */
        $people = json_decode((string) file_get_contents(database_path('data/town_hall_2027_participants.json')), true, 512, JSON_THROW_ON_ERROR);

        foreach (array_chunk($people, 500) as $chunk) {
            Participant::query()->insert(array_map(fn (array $p): array => [
                'event_id' => $event->id,
                'is_simulation' => false,
                'no' => $p['no'],
                'name' => $p['name'],
                'badge' => $p['badge'],
                'unit_kerja' => $p['unit_kerja'],
                'card_number' => $p['card_number'],
                'category' => $p['category'],
                'is_active' => $p['is_active'],
                'created_at' => $now,
                'updated_at' => $now,
            ], $chunk));
        }

        $this->command?->info('Peserta: '.count($people).' orang diimpor.');
    }
}
