<?php

declare(strict_types=1);

namespace App\Events;

use Illuminate\Broadcasting\Channel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;

/** "Doorbell" telling admin and display screens that event data changed (attendance, draw result, ...). */
final class DataChanged implements ShouldBroadcastNow
{
    use Dispatchable;

    public function __construct(public readonly int $eventId, public readonly string $scope) {}

    public function broadcastOn(): Channel
    {
        return new Channel("data.{$this->eventId}");
    }

    public function broadcastAs(): string
    {
        return 'data.changed';
    }

    /** @return array{scope: string, at: int} */
    public function broadcastWith(): array
    {
        return ['scope' => $this->scope, 'at' => now()->getTimestampMs()];
    }
}
