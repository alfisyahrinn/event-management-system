<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\ActivityCategory;
use App\Enums\DrawMode;
use App\Enums\DrawResultStatus;
use App\Enums\PrizeClaimStatus;
use App\Enums\PrizeStatus;
use App\Models\DrawResult;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/** What happens to a winner after the draw: confirm, drop, give the slot back, hand over the prize. */
final class WinnerService
{
    public function __construct(
        private readonly ActivityLogger $logger,
        private readonly StageService $stage,
        private readonly Doorbell $doorbell,
    ) {}

    public function confirm(DrawResult $result, User $by): DrawResult
    {
        $result->loadMissing(['event', 'prize']);

        DB::transaction(function () use ($result, $by): void {
            $result->update([
                'status' => DrawResultStatus::Confirmed->value,
                'confirmed_at' => now(),
                'confirmed_by' => $by->name,
            ]);

            if ($result->mode === DrawMode::Official) {
                $this->refreshPrizeStatus($result);
            }

            $this->logger->log($result->event, ActivityCategory::Winner, 'Konfirmasi Pemenang',
                "{$result->participant_name} ({$result->participant_badge}) dikonfirmasi memenangkan {$result->prize_tier_name} — {$result->prize_product_name}.",
                $result->mode, $by);
        });

        $this->doorbell->data($result->event_id, 'winner');

        return $result;
    }

    /** The winner is not present: the slot opens again and this person is not drawn again. */
    public function disqualify(DrawResult $result, string $reason, User $by): DrawResult
    {
        return $this->withdraw($result, DrawResultStatus::Disqualified, $reason, $by,
            'Gugurkan Pemenang',
            'digugurkan pada slot #%d %s. Alasan: %s',
            'Slot #%d Gugur — Siap Undi Ulang');
    }

    /** The win is cancelled and the person goes back into the pool for a later draw. */
    public function cancelAndReturn(DrawResult $result, string $reason, User $by): DrawResult
    {
        return $this->withdraw($result, DrawResultStatus::CancelledReturned, $reason, $by,
            'Batalkan & Kembalikan ke Pool',
            'dibatalkan & dikembalikan ke pool undian. Alasan: %3$s',
            'Slot #%d Dibatalkan');
    }

    public function updateClaim(DrawResult $result, PrizeClaimStatus $status, ?string $note, User $by): DrawResult
    {
        $result->loadMissing('event');

        DB::transaction(function () use ($result, $status, $note, $by): void {
            $result->update([
                'claim_status' => $status->value,
                'claim_note' => $note ?? $result->claim_note,
                'claimed_at' => $status->setsClaimedAt() ? now() : $result->claimed_at,
            ]);

            $this->logger->log($result->event, ActivityCategory::Winner, 'Status Pengambilan Hadiah',
                "Memperbarui status penyerahan hadiah menjadi {$status->value}.", actor: $by);
        });

        $this->doorbell->data($result->event_id, 'winner');

        return $result;
    }

    private function withdraw(
        DrawResult $result,
        DrawResultStatus $status,
        string $reason,
        User $by,
        string $action,
        string $descriptionFormat,
        string $labelFormat,
    ): DrawResult {
        $result->loadMissing('event');

        DB::transaction(function () use ($result, $status, $reason, $by, $action, $descriptionFormat): void {
            $result->update([
                'status' => $status->value,
                'cancelled_at' => now(),
                'cancelled_by' => $by->name,
                'cancel_reason' => $reason,
            ]);

            $detail = sprintf($descriptionFormat, $result->slot_index + 1, $result->prize_tier_name, $reason);
            $this->logger->log($result->event, ActivityCategory::Winner, $action,
                "{$result->participant_name} ({$result->participant_badge}) {$detail}", $result->mode, $by);
        });

        $this->stage->releaseSlot($result->event, $result, sprintf($labelFormat, $result->slot_index + 1));
        $this->doorbell->data($result->event_id, 'winner');

        return $result;
    }

    /** Prize status follows how many of its winners are confirmed / still active. */
    private function refreshPrizeStatus(DrawResult $result): void
    {
        $prize = $result->prize;
        $counts = DrawResult::query()
            ->where('prize_id', $prize->id)
            ->forMode(DrawMode::Official)
            ->selectRaw("SUM(status = 'CONFIRMED') AS confirmed, SUM(status IN ('CONFIRMED','PENDING')) AS active")
            ->first();

        $confirmed = (int) $counts->confirmed;
        $active = (int) $counts->active;

        $prize->update(['status' => match (true) {
            $confirmed >= $prize->quota => PrizeStatus::Finished->value,
            $active >= $prize->quota => PrizeStatus::AwaitingConfirmation->value,
            default => PrizeStatus::InProgress->value,
        }]);
    }
}
