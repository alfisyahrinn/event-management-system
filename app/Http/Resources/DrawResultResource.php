<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\DrawResult;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin DrawResult */
final class DrawResultResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => (string) $this->id,
            'eventId' => (string) $this->event_id,
            'mode' => $this->mode->value,
            'prizeId' => (string) $this->prize_id,
            'slotIndex' => $this->slot_index,
            'participantId' => (string) $this->participant_id,
            'participantName' => $this->participant_name,
            'participantBadge' => $this->participant_badge,
            'participantUnit' => $this->participant_unit,
            'participantCategory' => $this->participant_category->value,
            'prizeTierName' => $this->prize_tier_name,
            'prizeProductName' => $this->prize_product_name,
            'drawOrder' => $this->draw_order,
            'status' => $this->status->value,
            'claimStatus' => $this->claim_status->value,
            'claimNote' => $this->claim_note,
            'claimedAt' => $this->claimed_at?->toIso8601ZuluString(),
            'drawnAt' => $this->drawn_at->toIso8601ZuluString(),
            'drawnBy' => $this->drawn_by,
            'confirmedAt' => $this->confirmed_at?->toIso8601ZuluString(),
            'confirmedBy' => $this->confirmed_by,
            'cancelledAt' => $this->cancelled_at?->toIso8601ZuluString(),
            'cancelledBy' => $this->cancelled_by,
            'cancelReason' => $this->cancel_reason,
            'replacedByResultId' => $this->replaced_by_result_id ? (string) $this->replaced_by_result_id : null,
            'replacesResultId' => $this->replaces_result_id ? (string) $this->replaces_result_id : null,
        ];
    }
}
