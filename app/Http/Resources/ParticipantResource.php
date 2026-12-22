<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\Participant;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Card numbers are only sent when the request is marked with `pim.show_card_numbers` (admins).
 * Public screens never receive them.
 *
 * @mixin Participant
 */
final class ParticipantResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $attendance = $this->relationLoaded('attendance') ? $this->attendance : null;
        $hatAt = $attendance?->hat_distributed_at;

        return [
            'id' => (string) $this->id,
            'eventId' => (string) $this->event_id,
            'no' => $this->no,
            'name' => $this->name,
            'badge' => $this->badge,
            'unitKerja' => $this->unit_kerja,
            'cardNumber' => $request->attributes->get('pim.show_card_numbers', false) ? (string) $this->card_number : '',
            'category' => $this->category->value,
            'active' => $this->is_active,
            'attended' => $this->attended_at !== null,
            'checkInAt' => $this->attended_at?->toIso8601ZuluString(),
            'hatDistributed' => $hatAt !== null,
            'hatDistributedAt' => $hatAt?->toIso8601ZuluString(),
            'createdAt' => $this->created_at->toIso8601ZuluString(),
            'updatedAt' => $this->updated_at->toIso8601ZuluString(),
        ];
    }
}
