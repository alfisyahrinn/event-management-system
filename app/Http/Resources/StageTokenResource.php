<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\StageToken;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * The plain token is never stored. It is only present right after creation, when passed to the constructor.
 *
 * @mixin StageToken
 */
final class StageTokenResource extends JsonResource
{
    public function __construct($resource, private readonly ?string $plainToken = null)
    {
        parent::__construct($resource);
    }

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => (string) $this->id,
            'label' => $this->label,
            'eventId' => (string) $this->event_id,
            'token' => $this->plainToken ?? '',
            'pairingCode' => $this->pairing_code,
            'expiresAt' => $this->expires_at->toIso8601ZuluString(),
            'revoked' => $this->revoked_at !== null || $this->expires_at->isPast(),
            'lastSeenAt' => $this->last_seen_at?->toIso8601ZuluString(),
        ];
    }
}
