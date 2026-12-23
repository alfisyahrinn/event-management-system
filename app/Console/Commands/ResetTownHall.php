<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Services\TownHallResetService;
use Illuminate\Console\Command;

final class ResetTownHall extends Command
{
    protected $signature = 'pim:reset-town-hall {--force : Run without asking for confirmation}';

    protected $description = 'DELETES every event, participant, prize, draw result, check-in, device token and log, then recreates only "Town Hall Meeting 2027" with the real data. Accounts are kept.';

    public function handle(TownHallResetService $reset): int
    {
        if (! $this->option('force')) {
            $this->warn('Ini MENGHAPUS semua acara, peserta, hadiah, hasil undian, absensi, token layar, dan log. Akun pengguna tidak dihapus.');

            if (! $this->confirm('Lanjutkan dan buat ulang hanya "Town Hall Meeting 2027"?', false)) {
                $this->info('Dibatalkan, tidak ada yang diubah.');

                return self::SUCCESS;
            }
        }

        $event = $reset->reset();

        $this->info($event
            ? "Selesai. Acara: {$event->name} (aktif), {$event->prizes()->count()} kategori hadiah, {$event->participants()->count()} peserta."
            : 'Selesai, tetapi acara tidak terbentuk. Periksa log.');

        return $event ? self::SUCCESS : self::FAILURE;
    }
}
