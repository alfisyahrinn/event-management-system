<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\Event;
use App\Support\EventSettings;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Event */
final class EventResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => (string) $this->id,
            'name' => $this->name,
            'subtitle' => $this->subtitle,
            'luckyDrawTitle' => $this->lucky_draw_title,
            'description' => (string) $this->description,
            'date' => $this->date->format('Y-m-d'),
            'startTime' => $this->start_time,
            'endTime' => $this->end_time,
            'location' => $this->location,
            'year' => $this->year,
            'status' => $this->status->value,
            'isActive' => $this->is_active,
            'configLocked' => $this->config_locked,
            'settings' => EventSettings::merge($this->settings),
            'participantsCount' => $this->whenCounted('participants'),
            'prizesCount' => $this->whenCounted('prizes'),
            'winnersCount' => $this->when($this->getAttribute('winners_count') !== null, fn (): int => (int) $this->winners_count),
            'createdAt' => $this->created_at->toIso8601ZuluString(),
            'updatedAt' => $this->updated_at->toIso8601ZuluString(),
        ];
    }
}
