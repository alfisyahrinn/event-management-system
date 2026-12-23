<?php

declare(strict_types=1);

namespace App\Events;

use Illuminate\Broadcasting\Channel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;

/**
 * "Doorbell" for stage and display screens. It carries only the stage state (view mode, phase, slot number, opaque
 * ids: no names, no card numbers), so a public channel leaks nothing. Winners and participants are never sent here;
 * screens fetch those through the authenticated endpoint.
 */
final class StageChanged implements ShouldBroadcastNow
{
    use Dispatchable;

    /** @param  array<string, mixed>  $stage */
    public function __construct(public readonly int $eventId, public readonly int $sequence, public readonly array $stage = []) {}

    public function broadcastOn(): Channel
    {
        return new Channel("stage.{$this->eventId}");
    }

    public function broadcastAs(): string
    {
        return 'stage.changed';
    }

    /** @return array<string, mixed> */
    public function broadcastWith(): array
    {
        return ['sequence' => $this->sequence, 'stage' => $this->stage];
    }
}
