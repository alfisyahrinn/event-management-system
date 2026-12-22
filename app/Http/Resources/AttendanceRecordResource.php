<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\AttendanceRecord;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Needs the `participant` relation loaded (the snapshot always does).
 *
 * @mixin AttendanceRecord
 */
final class AttendanceRecordResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $participant = $this->participant;

        return [
            'id' => (string) $this->id,
            'eventId' => (string) $this->event_id,
            'participantId' => (string) $this->participant_id,
            'badge' => $participant->badge,
            'name' => $participant->name,
            'unitKerja' => $participant->unit_kerja,
            'category' => $participant->category->value,
            'cardNumber' => $request->attributes->get('pim.show_card_numbers', false) ? (string) $participant->card_number : '',
            'checkedInAt' => $this->checked_in_at->toIso8601ZuluString(),
            'deskName' => $this->desk_name,
            'operatorName' => $this->operator_name,
            'hatEligible' => $this->hat_eligible,
            'hatDistributed' => $this->hat_distributed_at !== null,
            'hatDistributedAt' => $this->hat_distributed_at?->toIso8601ZuluString(),
        ];
    }
}
