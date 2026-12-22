<?php

declare(strict_types=1);

namespace App\Http\Controllers\Live;

use App\Http\Controllers\Controller;
use App\Http\Requests\Live\SimulationRequest;
use App\Models\Event;
use App\Services\SimulationService;
use App\Support\Toast;
use Illuminate\Http\JsonResponse;

final class SimulationController extends Controller
{
    public function __construct(private readonly SimulationService $simulation) {}

    public function generate(SimulationRequest $request, Event $event): JsonResponse
    {
        $count = $this->simulation->generatePool($event, (int) $request->validated('count'));

        return response()->json([
            'count' => $count,
            'toast' => Toast::success('Data simulasi siap', "{$count} peserta fiktif berhasil dibuat."),
        ]);
    }

    public function reset(Event $event): JsonResponse
    {
        $this->simulation->reset($event);

        return response()->json(['toast' => Toast::success('Mode simulasi direset', 'Data resmi tetap aman.')]);
    }
}
