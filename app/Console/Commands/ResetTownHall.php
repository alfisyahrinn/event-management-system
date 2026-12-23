<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Models\Event;
use Database\Seeders\EventSeeder;
use Database\Seeders\TownHallDataSeeder;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

final class ResetTownHall extends Command
{
    protected $signature = 'pim:reset-town-hall {--force : Run without asking for confirmation}';

    protected $description = 'DELETES every event, participant, prize, draw result, check-in, device token and log, then recreates only "Town Hall Meeting 2027" with the real data. Accounts are kept.';

    /** Everything about events; users and sessions stay. */
    private const TABLES = [
        'draw_results', 'attendance_records', 'activity_logs', 'stage_heartbeats', 'stage_tokens',
        'stage_states', 'participants', 'prizes', 'events',
    ];

    public function handle(): int
    {
        if (! $this->option('force')) {
            $this->warn('Ini MENGHAPUS semua acara, peserta, hadiah, hasil undian, absensi, token layar, dan log. Akun pengguna tidak dihapus.');

            if (! $this->confirm('Lanjutkan dan buat ulang hanya "Town Hall Meeting 2027"?', false)) {
                $this->info('Dibatalkan, tidak ada yang diubah.');

                return self::SUCCESS;
            }
        }

        $eventIds = Event::query()->pluck('id');

        Schema::disableForeignKeyConstraints();
        foreach (self::TABLES as $table) {
            DB::table($table)->truncate();
        }
        Schema::enableForeignKeyConstraints();

        foreach ($eventIds as $id) {
            Cache::forget("pim:data-version:{$id}");
            Cache::forget("pim:last-scan:{$id}");
        }

        $this->callSilently('db:seed', ['--class' => EventSeeder::class, '--force' => true]);
        $this->call('db:seed', ['--class' => TownHallDataSeeder::class, '--force' => true]);

        $event = Event::query()->where('is_active', true)->first();
        $this->info($event
            ? "Selesai. Acara: {$event->name} (aktif), {$event->prizes()->count()} kategori hadiah, {$event->participants()->count()} peserta."
            : 'Selesai, tetapi acara tidak terbentuk. Periksa log.');

        return $event ? self::SUCCESS : self::FAILURE;
    }
}
