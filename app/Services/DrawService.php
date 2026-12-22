<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\ActivityCategory;
use App\Enums\DrawMode;
use App\Enums\DrawResultStatus;
use App\Enums\PrizeClaimStatus;
use App\Enums\PrizeStatus;
use App\Exceptions\BusinessRuleException;
use App\Models\DrawResult;
use App\Models\Event;
use App\Models\Participant;
use App\Models\Prize;
use App\Models\User;
use App\Support\EventSettings;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;

/** Picks winners. The pick happens here, on the server, with a cryptographically secure random number. */
final class DrawService
{
    public function __construct(
        private readonly ActivityLogger $logger,
        private readonly StageService $stage,
        private readonly Doorbell $doorbell,
    ) {}

    public function draw(Event $event, Prize $prize, int $slotIndex, DrawMode $mode, User $operator): DrawResult
    {
        try {
            $result = DB::transaction(fn (): DrawResult => $this->pickWinner($event, $prize, $slotIndex, $mode, $operator));
        } catch (UniqueConstraintViolationException) {
            // The database refused a second winner for the same slot or person: another draw won the race.
            throw BusinessRuleException::because('Pengundian sedang diproses. Mohon tunggu sebentar.');
        }

        $this->stage->markPending($event, $result);
        $this->doorbell->data($event->id, 'draw');

        return $result;
    }

    /** Wipes the official draw of an event (prizes go back to "not started") so it can be drawn again. */
    public function resetOfficial(Event $event, string $reason): void
    {
        DB::transaction(function () use ($event, $reason): void {
            DrawResult::query()->where('event_id', $event->id)->forMode(DrawMode::Official)->delete();
            Prize::query()->where('event_id', $event->id)->update(['status' => PrizeStatus::NotStarted->value]);
            $event->update(['settings' => [...EventSettings::merge($event->settings), 'eligibilityLocked' => false]]);

            $this->logger->log($event, ActivityCategory::System, 'Reset Undian Resmi',
                "Reset undian resmi dilakukan oleh Super Admin. Alasan: {$reason}", DrawMode::Official);
        });

        $this->stage->resetRound($event, 'Reset Undian Resmi');
        $this->doorbell->data($event->id, 'draw');
    }

    private function pickWinner(Event $event, Prize $prize, int $slotIndex, DrawMode $mode, User $operator): DrawResult
    {
        // Lock the event row: two operators drawing at the same time are handled one after the other.
        Event::query()->whereKey($event->id)->lockForUpdate()->firstOrFail();

        $slotNumber = $slotIndex + 1;
        $holders = DrawResult::query()->where('prize_id', $prize->id)->forMode($mode)->holdingSlot();

        if ((clone $holders)->where('slot_index', $slotIndex)->exists()) {
            throw BusinessRuleException::because("Slot kartu #{$slotNumber} sudah memiliki pemenang aktif.");
        }
        if ((clone $holders)->count() >= $prize->quota) {
            throw BusinessRuleException::because('Kuota hadiah telah terpenuhi.');
        }

        // One person can win only once per event and mode (cancelled-and-returned winners may be drawn again).
        $blocked = DrawResult::query()
            ->where('event_id', $event->id)
            ->forMode($mode)
            ->whereIn('status', DrawResultStatus::values(DrawResultStatus::blocking()))
            ->select('participant_id');

        $candidateIds = Participant::query()
            ->where('event_id', $event->id)
            ->inPool($mode)
            ->eligible()
            ->whereNotIn('id', $blocked)
            ->pluck('id')
            ->all();

        if ($candidateIds === []) {
            throw BusinessRuleException::because('Tidak ada peserta yang memenuhi syarat untuk diundi.');
        }

        $winner = Participant::query()->findOrFail($candidateIds[random_int(0, count($candidateIds) - 1)]);
        $now = now();

        $replaced = DrawResult::query()
            ->where('prize_id', $prize->id)
            ->forMode($mode)
            ->where('slot_index', $slotIndex)
            ->whereIn('status', [DrawResultStatus::Disqualified->value, DrawResultStatus::CancelledReturned->value])
            ->orderBy('id')
            ->first();

        $result = DrawResult::create([
            'event_id' => $event->id,
            'prize_id' => $prize->id,
            'participant_id' => $winner->id,
            'mode' => $mode->value,
            'slot_index' => $slotIndex,
            'draw_order' => DrawResult::query()->where('event_id', $event->id)->forMode($mode)->count() + 1,
            'participant_name' => $winner->name,
            'participant_badge' => $winner->badge,
            'participant_unit' => $winner->unit_kerja,
            'participant_category' => $winner->category->value,
            'prize_tier_name' => $prize->tier_name,
            'prize_product_name' => $prize->product_name,
            // Attendance was verified by RFID, so a drawn winner is confirmed straight away.
            'status' => DrawResultStatus::Confirmed->value,
            'confirmed_at' => $now,
            'confirmed_by' => 'Terverifikasi Absensi RFID',
            'claim_status' => PrizeClaimStatus::NotClaimed->value,
            'drawn_at' => $now,
            'drawn_by' => $operator->name,
            'replaces_result_id' => $replaced?->id,
        ]);

        if ($mode === DrawMode::Official) {
            $event->update(['settings' => [...EventSettings::merge($event->settings), 'eligibilityLocked' => true]]);
            $prize->update(['status' => PrizeStatus::AwaitingConfirmation->value]);
        }

        $this->logger->log($event, ActivityCategory::Draw,
            $mode === DrawMode::Simulation ? 'Undian Simulasi' : 'Pengundian Resmi',
            "{$prize->tier_name} ({$prize->product_name}) Slot #{$slotNumber}: terpilih {$winner->name} ({$winner->badge}) dari ".count($candidateIds).' peserta eligible.',
            $mode, $operator);

        return $result;
    }
}
