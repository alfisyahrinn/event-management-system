<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\ActivityCategory;
use App\Enums\DrawMode;
use App\Models\DrawResult;
use App\Models\Event;
use App\Models\Participant;
use Illuminate\Support\Facades\DB;

/** Rehearsal mode ("gladi bersih"): fake participants and results that never touch the official draw. */
final class SimulationService
{
    public const MIN_PARTICIPANTS = 50;

    public const MAX_PARTICIPANTS = 1000;

    public function __construct(
        private readonly ActivityLogger $logger,
        private readonly EventService $events,
        private readonly StageService $stage,
        private readonly Doorbell $doorbell,
    ) {}

    /** Replaces the rehearsal pool (and its results) with a fresh set of made-up participants. */
    public function generatePool(Event $event, int $count): int
    {
        $count = max(self::MIN_PARTICIPANTS, min(self::MAX_PARTICIPANTS, $count));

        DB::transaction(function () use ($event, $count): void {
            DrawResult::query()->where('event_id', $event->id)->forMode(DrawMode::Simulation)->delete();
            Participant::query()->where('event_id', $event->id)->inPool(DrawMode::Simulation)->delete();

            $this->events->insertSampleParticipants($event, $count, '901', '00099', withAttendance: false, simulation: true);

            $this->logger->log($event, ActivityCategory::Draw, 'Generate Peserta Simulasi',
                "Membuat {$count} peserta fiktif untuk Mode Simulasi.", DrawMode::Simulation);
        });

        $this->stage->resetRound($event, 'Generate Peserta Simulasi', onlyIfSimulation: true);
        $this->doorbell->data($event->id, 'simulation');

        return $count;
    }

    public function reset(Event $event): void
    {
        DB::transaction(function () use ($event): void {
            DrawResult::query()->where('event_id', $event->id)->forMode(DrawMode::Simulation)->delete();

            $this->logger->log($event, ActivityCategory::Draw, 'Reset Simulasi',
                'Seluruh hasil simulasi direset tanpa memengaruhi undian resmi.', DrawMode::Simulation);
        });

        $this->stage->resetRound($event, 'Reset Simulasi', onlyIfSimulation: true);
        $this->doorbell->data($event->id, 'simulation');
    }
}
