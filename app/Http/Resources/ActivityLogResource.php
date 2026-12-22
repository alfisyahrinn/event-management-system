<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\ActivityLog;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin ActivityLog */
final class ActivityLogResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => (string) $this->id,
            'eventId' => $this->event_id ? (string) $this->event_id : '',
            'timestamp' => $this->created_at->toIso8601ZuluString(),
            'actorName' => $this->actor_name,
            'actorRole' => $this->actor_role->value,
            'action' => $this->action,
            'category' => $this->category->value,
            'description' => $this->description,
            'mode' => $this->mode?->value,
        ];
    }
}
