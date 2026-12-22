<?php

declare(strict_types=1);

namespace App\Http\Controllers\Live;

use App\Enums\DrawMode;
use App\Http\Controllers\Controller;
use App\Http\Requests\Live\DrawRequest;
use App\Http\Requests\Live\ReasonRequest;
use App\Http\Resources\DrawResultResource;
use App\Http\Resources\EventResource;
use App\Http\Resources\PrizeResource;
use App\Models\Event;
use App\Services\DrawService;
use App\Services\StageService;
use App\Support\Toast;
use Illuminate\Http\JsonResponse;

final class DrawController extends Controller
{
    public function __construct(
        private readonly DrawService $draws,
        private readonly StageService $stage,
    ) {}

    /** Picks the winner for one prize slot. The result is final: the screen only animates it. */
    public function store(DrawRequest $request, Event $event): JsonResponse
    {
        $prize = $event->prizes()->findOrFail($request->validated('prize_id'));
        $mode = $request->filled('mode')
            ? DrawMode::from($request->validated('mode'))
            : $this->stage->ensureFor($event)->mode;

        $result = $this->draws->draw($event, $prize, (int) $request->validated('slot_index'), $mode, $request->user());

        return response()->json([
            'result' => (new DrawResultResource($result))->resolve($request),
            'prize' => (new PrizeResource($prize->refresh()))->resolve($request),
            'event' => (new EventResource($event->refresh()))->resolve($request),
        ]);
    }

    public function reset(ReasonRequest $request, Event $event): JsonResponse
    {
        $this->draws->resetOfficial($event, $request->validated('reason'));

        return response()->json(['toast' => Toast::success('Undian resmi direset')]);
    }
}
