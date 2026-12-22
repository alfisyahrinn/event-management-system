<?php

declare(strict_types=1);

namespace App\Events;

use Illuminate\Broadcasting\Channel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;

/**
 * "Doorbell" for stage and display screens. It carries no data except the sequence number, so a public channel
 * leaks nothing; screens then fetch the real data through the authenticated endpoint.
 */
final class StageChanged implements ShouldBroadcastNow
{
    use Dispatchable;

    public function __construct(public readonly int $eventId, public readonly int $sequence) {}

    public function broadcastOn(): Channel
    {
        return new Channel("stage.{$this->eventId}");
    }

    public function broadcastAs(): string
    {
        return 'stage.changed';
    }

    /** @return array{sequence: int} */
    public function broadcastWith(): array
    {
        return ['sequence' => $this->sequence];
    }
}
