<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\StageState;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin StageState */
final class StageStateResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'eventId' => (string) $this->event_id,
            'mode' => $this->mode->value,
            'viewMode' => $this->view_mode->value,
            'activePrizeId' => $this->active_prize_id ? (string) $this->active_prize_id : null,
            'phase' => $this->phase->value,
            'activeSlotIndex' => $this->active_slot_index,
            'revealedSlotIndices' => array_values($this->revealed_slots ?? []),
            'pendingWinnerResultId' => $this->pending_result_id ? (string) $this->pending_result_id : null,
            'stopDurationMs' => $this->stop_duration_ms,
            'countdownValue' => $this->countdown_value,
            'autoRunning' => $this->auto_running,
            'paused' => $this->paused,
            'blankScreen' => $this->blank_screen,
            'audioUnlocked' => $this->audio_unlocked,
            'sequence' => $this->sequence,
            'lastCommandId' => $this->last_command_id,
            'lastCommandLabel' => $this->last_command_label,
            'updatedAt' => $this->updated_at->toIso8601ZuluString(),
        ];
    }
}
