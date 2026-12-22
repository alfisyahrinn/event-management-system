<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Models\Event;
use App\Services\PrizeImportService;
use Illuminate\Console\Command;
use InvalidArgumentException;

final class ImportPrizes extends Command
{
    protected $signature = 'pim:import-prizes
        {file : JSON file (prize list, or the old data/pim_event_state.json)}
        {--event= : Event id (default: the active event)}
        {--legacy-event= : When reading the old state file, take the prizes of this old event id}
        {--replace : Delete the current prizes of the event first}';

    protected $description = 'Import prize categories from a JSON file into an event';

    public function handle(PrizeImportService $import): int
    {
        $event = $this->option('event')
            ? Event::query()->find($this->option('event'))
            : Event::query()->where('is_active', true)->first();

        if ($event === null) {
            $this->error('Acara tidak ditemukan.');

            return self::FAILURE;
        }

        try {
            $rows = $import->readFile((string) $this->argument('file'), $this->option('legacy-event'));
        } catch (InvalidArgumentException $e) {
            $this->error($e->getMessage());

            return self::FAILURE;
        }

        $count = $import->import($event, $rows, (bool) $this->option('replace'));

        $count === 0
            ? $this->warn("Acara \"{$event->name}\" sudah punya hadiah, tidak ada yang diimpor (pakai --replace untuk mengganti).")
            : $this->info("{$count} hadiah diimpor ke \"{$event->name}\".");

        return self::SUCCESS;
    }
}
