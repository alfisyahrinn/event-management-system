<?php

declare(strict_types=1);

namespace App\Http\Controllers\Live;

use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Services\Doorbell;
use App\Services\EventService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class AudioController extends Controller
{
    public function __construct(
        private readonly EventService $events,
        private readonly Doorbell $doorbell,
    ) {}

    public function __invoke(Request $request, Event $event): JsonResponse
    {
        $audio = $request->validate([
            'muted' => ['sometimes', 'boolean'],
            'master_volume' => ['sometimes', 'integer', 'between:0,100'],
            'music_volume' => ['sometimes', 'integer', 'between:0,100'],
            'sfx_volume' => ['sometimes', 'integer', 'between:0,100'],
        ]);

        // stored in the same camelCase keys the screens read
        $camel = collect($audio)->mapWithKeys(fn ($value, string $key): array => [lcfirst(str_replace('_', '', ucwords($key, '_'))) => $value]);
        $this->events->updateAudio($event, $camel->all());
        $this->doorbell->data($event->id, 'audio');

        return response()->json(['ok' => true]);
    }
}
