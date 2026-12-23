<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\ActivityCategory;
use App\Models\Event;
use App\Models\User;
use Database\Seeders\EventSeeder;
use Database\Seeders\TownHallDataSeeder;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/** Wipes every event and everything under it, then recreates only "Town Hall Meeting 2027" with the real data. Accounts stay. */
final class TownHallResetService
{
    /** Everything about events; users and sessions stay. */
    private const TABLES = [
        'draw_results', 'attendance_records', 'activity_logs', 'stage_heartbeats', 'stage_tokens',
        'stage_states', 'participants', 'prizes', 'events',
    ];

    public function __construct(private readonly ActivityLogger $logger) {}

    public function reset(?User $actor = null): ?Event
    {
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

        Artisan::call('db:seed', ['--class' => EventSeeder::class, '--force' => true]);
        Artisan::call('db:seed', ['--class' => TownHallDataSeeder::class, '--force' => true]);

        $event = Event::query()->where('is_active', true)->first();

        if ($event !== null) {
            $this->logger->log($event, ActivityCategory::System, 'Reset Seluruh Data',
                'Semua data acara dihapus dan dibuat ulang hanya untuk "'.$event->name.'".', actor: $actor);
        }

        return $event;
    }
}
