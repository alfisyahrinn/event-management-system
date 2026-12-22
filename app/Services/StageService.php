<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\ActivityCategory;
use App\Enums\DrawMode;
use App\Enums\DrawPhase;
use App\Enums\StageViewMode;
use App\Models\DrawResult;
use App\Models\Event;
use App\Models\Prize;
use App\Models\StageState;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/** Owns the shared "what is on the big screen right now" state. Every change bumps `sequence` and rings the doorbell. */
final class StageService
{
    /** Columns a control screen may change directly through the stage endpoint. */
    private const PATCHABLE = [
        'view_mode', 'active_prize_id', 'phase', 'active_slot_index', 'revealed_slots', 'pending_result_id',
        'stop_duration_ms', 'countdown_value', 'auto_running', 'paused', 'blank_screen', 'audio_unlocked',
    ];

    public function __construct(
        private readonly Doorbell $doorbell,
        private readonly ActivityLogger $logger,
    ) {}

    public function ensureFor(Event $event): StageState
    {
        return StageState::query()->firstOrCreate(
            ['event_id' => $event->id],
            [
                'mode' => DrawMode::Official->value,
                'view_mode' => StageViewMode::CardsReady->value,
                'active_prize_id' => $event->prizes()->value('id'),
                'phase' => DrawPhase::Idle->value,
                'revealed_slots' => [],
                'last_command_id' => $this->newCommandId(),
                'last_command_label' => 'Siap digunakan',
            ],
        );
    }

    /**
     * Apply a partial change coming from the control screen.
     *
     * @param  array<string, mixed>  $changes  snake_case columns, only PATCHABLE ones are used
     */
    public function patch(Event $event, array $changes, ?string $label = null): StageState
    {
        return $this->apply($event, Arr::only($changes, self::PATCHABLE), $label);
    }

    public function selectPrize(Event $event, Prize $prize): StageState
    {
        $state = $this->ensureFor($event);

        return $this->apply($event, [
            'active_prize_id' => $prize->id,
            'view_mode' => StageViewMode::CardsReady->value,
            'phase' => DrawPhase::Idle->value,
            'active_slot_index' => null,
            'revealed_slots' => $this->activeSlots($event, $prize->id, $state->mode),
            'countdown_value' => null,
            'pending_result_id' => null,
            'auto_running' => false,
            'paused' => false,
            'blank_screen' => false,
        ], 'Pilih Hadiah');
    }

    public function setViewMode(Event $event, StageViewMode $mode, ?string $label = null): StageState
    {
        return $this->apply($event, [
            'view_mode' => $mode->value,
            'blank_screen' => $mode === StageViewMode::Blank,
            'phase' => ($mode === StageViewMode::CardsReady ? DrawPhase::Entrance : DrawPhase::Idle)->value,
        ], $label ?? $mode->value);
    }

    public function setDrawMode(Event $event, DrawMode $mode): StageState
    {
        $state = $this->ensureFor($event);

        $this->logger->log(
            $event,
            ActivityCategory::Draw,
            $mode === DrawMode::Simulation ? 'Mode Simulasi' : 'Mode Resmi',
            'Berpindah ke '.($mode === DrawMode::Simulation ? 'Mode Simulasi / Gladi Bersih' : 'Mode Undian Resmi').'.',
            $mode,
        );

        return $this->apply($event, [
            'mode' => $mode->value,
            'revealed_slots' => $state->active_prize_id ? $this->activeSlots($event, $state->active_prize_id, $mode) : [],
            'active_slot_index' => null,
            'phase' => DrawPhase::Idle->value,
            'auto_running' => false,
            'paused' => false,
        ], $mode === DrawMode::Simulation ? 'Masuk Mode Simulasi' : 'Kembali ke Mode Resmi');
    }

    /** A drawn card finished its reveal on screen: show its slot and clear the "pending" marker. */
    public function reveal(Event $event, int $slotIndex): StageState
    {
        $state = $this->ensureFor($event);
        $revealed = array_values(array_unique([...$state->revealed_slots, $slotIndex]));

        return $this->apply($event, [
            'revealed_slots' => $revealed,
            'phase' => DrawPhase::Reveal->value,
            'active_slot_index' => $slotIndex,
            'pending_result_id' => null,
        ], 'Kartu #'.($slotIndex + 1).' Terbuka');
    }

    /** Back to idle after a winner was dropped or returned to the pool; frees that slot on screen. */
    public function releaseSlot(Event $event, DrawResult $result, string $label): StageState
    {
        $state = $this->ensureFor($event);
        $revealed = $state->active_prize_id === $result->prize_id
            ? array_values(array_filter($state->revealed_slots, fn (int $slot): bool => $slot !== $result->slot_index))
            : $state->revealed_slots;

        return $this->apply($event, [
            'revealed_slots' => $revealed,
            'active_slot_index' => null,
            'phase' => DrawPhase::Idle->value,
        ], $label);
    }

    /** Clears the round (after a reset): nothing revealed, nothing running. */
    public function resetRound(Event $event, string $label, bool $onlyIfSimulation = false): StageState
    {
        $state = $this->ensureFor($event);

        if ($onlyIfSimulation && $state->mode !== DrawMode::Simulation) {
            return $state;
        }

        return $this->apply($event, [
            'revealed_slots' => [],
            'active_slot_index' => null,
            'phase' => DrawPhase::Idle->value,
            'auto_running' => false,
            'paused' => false,
            'countdown_value' => null,
        ], $label);
    }

    /** The event just became the active one: point the screen at its first prize with nothing revealed. */
    public function resetForActivation(Event $event): StageState
    {
        $this->ensureFor($event);

        return $this->apply($event, [
            'active_prize_id' => $event->prizes()->value('id'),
            'revealed_slots' => [],
            'active_slot_index' => null,
            'phase' => DrawPhase::Idle->value,
        ], 'Acara Diaktifkan');
    }

    /** Remember which result is being drawn. Does not bump the sequence: the next stage command carries it. */
    public function markPending(Event $event, DrawResult $result): void
    {
        StageState::query()->where('event_id', $event->id)->update(['pending_result_id' => $result->id]);
    }

    /**
     * @param  array<string, mixed>  $changes
     */
    private function apply(Event $event, array $changes, ?string $label): StageState
    {
        $this->ensureFor($event);

        $state = DB::transaction(function () use ($event, $changes, $label): StageState {
            $state = StageState::query()->where('event_id', $event->id)->lockForUpdate()->firstOrFail();
            $state->fill($changes);
            $state->sequence = $state->sequence + 1;
            $state->last_command_id = $this->newCommandId();
            $state->last_command_label = $label ?? $state->last_command_label;
            $state->save();

            return $state;
        });

        $this->doorbell->stage($state);

        return $state;
    }

    /** @return list<int> */
    private function activeSlots(Event $event, int $prizeId, DrawMode $mode): array
    {
        return DrawResult::query()
            ->where('event_id', $event->id)
            ->where('prize_id', $prizeId)
            ->forMode($mode)
            ->holdingSlot()
            ->orderBy('slot_index')
            ->pluck('slot_index')
            ->map(fn ($slot): int => (int) $slot)
            ->all();
    }

    private function newCommandId(): string
    {
        return 'cmd_'.Str::lower(Str::random(12));
    }
}
