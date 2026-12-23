<?php

declare(strict_types=1);

namespace App\Services;

use App\Events\DataChanged;
use App\Events\StageChanged;
use App\Http\Resources\StageStateResource;
use App\Models\StageState;
use Illuminate\Support\Facades\Cache;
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
        $this->safely(fn () => StageChanged::dispatch($state->event_id, $state->sequence, (new StageStateResource($state))->resolve()));
    }

    /** Screens that cannot hear the bell compare this counter instead (see the sequence endpoint). */
    public static function dataVersion(int $eventId): int
    {
        return (int) Cache::get("pim:data-version:{$eventId}", 0);
    }

    public function data(int $eventId, string $scope): void
    {
        Cache::add("pim:data-version:{$eventId}", 0);
        Cache::increment("pim:data-version:{$eventId}");

        $this->safely(fn () => DataChanged::dispatch($eventId, $scope));
    }

    /** Rings after the HTTP response has been sent, so the operator never waits for the WebSocket service. */
    private function safely(callable $ring): void
    {
        defer(function () use ($ring): void {
            try {
                $ring();
            } catch (Throwable $e) {
                Log::warning('Realtime doorbell failed: '.$e->getMessage());
            }
        });
    }
}
