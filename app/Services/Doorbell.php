<?php

declare(strict_types=1);

namespace App\Services;

use App\Events\DataChanged;
use App\Events\StageChanged;
use App\Models\StageState;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Rings the realtime doorbell. If the WebSocket server (Reverb) is down this must never fail the request:
 * screens fall back to polling, so a missed ring only costs a little delay.
 */
final class Doorbell
{
    public function stage(StageState $state): void
    {
        $this->safely(fn () => StageChanged::dispatch($state->event_id, $state->sequence));
    }

    public function data(int $eventId, string $scope): void
    {
        $this->safely(fn () => DataChanged::dispatch($eventId, $scope));
    }

    private function safely(callable $ring): void
    {
        try {
            $ring();
        } catch (Throwable $e) {
            Log::warning('Realtime doorbell failed: '.$e->getMessage());
        }
    }
}
