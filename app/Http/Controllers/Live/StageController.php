<?php

declare(strict_types=1);

namespace App\Http\Controllers\Live;

use App\Enums\DrawMode;
use App\Enums\Permission;
use App\Enums\StageViewMode;
use App\Http\Controllers\Controller;
use App\Http\Requests\Live\HeartbeatRequest;
use App\Http\Requests\Live\StageCommandRequest;
use App\Http\Requests\Live\StagePatchRequest;
use App\Http\Resources\AttendanceRecordResource;
use App\Http\Resources\DrawResultResource;
use App\Http\Resources\PrizeResource;
use App\Http\Resources\StageStateResource;
use App\Models\AttendanceRecord;
use App\Models\DrawResult;
use App\Models\Event;
use App\Models\Participant;
use App\Models\StageState;
use App\Models\User;
use App\Services\AttendanceService;
use App\Services\Doorbell;
use App\Services\StageService;
use App\Services\StageTokenService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

/** Commands for the big screen. Every answer carries the new stage state so the caller updates at once. */
final class StageController extends Controller
{
    public function __construct(
        private readonly StageService $stage,
        private readonly StageTokenService $tokens,
    ) {}

    public function patch(StagePatchRequest $request, Event $event): JsonResponse
    {
        return $this->respond($request, $this->stage->patch($event, $request->columns(), $request->label()));
    }

    public function selectPrize(StageCommandRequest $request, Event $event): JsonResponse
    {
        $prize = $event->prizes()->findOrFail($request->validated('prize_id'));

        return $this->respond($request, $this->stage->selectPrize($event, $prize));
    }

    public function setViewMode(StageCommandRequest $request, Event $event): JsonResponse
    {
        return $this->respond($request, $this->stage->setViewMode(
            $event,
            StageViewMode::from($request->validated('view_mode')),
            $request->validated('label'),
        ));
    }

    public function setMode(StageCommandRequest $request, Event $event): JsonResponse
    {
        return $this->respond($request, $this->stage->setDrawMode($event, DrawMode::from($request->validated('mode'))));
    }

    public function reveal(StageCommandRequest $request, Event $event): JsonResponse
    {
        return $this->respond($request, $this->stage->reveal($event, (int) $request->validated('slot_index')));
    }

    /** A screen says it is alive (used for the "N screens connected" badge). */
    public function heartbeat(HeartbeatRequest $request, Event $event): JsonResponse
    {
        $this->tokens->heartbeat($event, $request->validated('tab_id'), $request->validated('label'));

        return response()->json(['ok' => true]);
    }

    /** The small part of the data that changes on every stage command, so screens need not reload everything. */
    public function state(Request $request, Event $event): JsonResponse
    {
        abort_unless($this->mayReadDraw($request), 403);

        return response()->json($this->statePayload($request, $event));
    }

    /** Device-token screens and roles with draw access may read results; an attendance-only login may not. */
    private function mayReadDraw(Request $request): bool
    {
        $user = $request->user();

        return ! $user instanceof User || $user->hasPermission(Permission::ViewDrawData);
    }

    /** @return array<string, mixed> */
    private function statePayload(Request $request, Event $event): array
    {
        $state = $this->stage->ensureFor($event);
        $results = DrawResult::query()->where('event_id', $event->id)->orderBy('draw_order')->get();

        return [
            'stageState' => (new StageStateResource($state))->resolve($request),
            'drawResults' => DrawResultResource::collection($results->where('mode', DrawMode::Official)->values())->resolve($request),
            'simulationResults' => DrawResultResource::collection($results->where('mode', DrawMode::Simulation)->values())->resolve($request),
            'prizes' => PrizeResource::collection($event->prizes()->get())->resolve($request),
        ];
    }

    /**
     * Cheap "did anything change?" check for screens that fall back to polling.
     * With ?since=N the full stage data comes along as soon as the sequence differs, saving the second round trip.
     */
    public function sequence(Request $request, Event $event): JsonResponse
    {
        $state = StageState::query()->where('event_id', $event->id)->first(['sequence', 'updated_at']);
        $sequence = $state?->sequence ?? 0;

        $payload = [
            'sequence' => $sequence,
            'dataVersion' => Doorbell::dataVersion($event->id),
            'updatedAt' => $state?->updated_at?->getTimestampMs() ?? 0,
        ];

        if ($this->mayReadDraw($request) && $request->query->has('since') && (int) $request->query('since') !== $sequence) {
            $payload['stage'] = $this->statePayload($request, $event);
        }

        return response()->json($payload);
    }

    /**
     * Everything the front-of-house monitor needs after a tap, in one small answer (no card numbers, no full lists):
     * the tap itself, the headcount and the latest check-ins.
     */
    public function lastScan(Request $request, Event $event): JsonResponse
    {
        $request->attributes->set('pim.show_card_numbers', false);

        $active = Participant::query()->where('event_id', $event->id)->inPool(DrawMode::Official)->where('is_active', true);
        $recent = AttendanceRecord::query()->where('event_id', $event->id)->with('participant')
            ->orderByDesc('checked_in_at')->limit(5)->get();

        return response()->json([
            'lastScan' => Cache::get(AttendanceService::lastScanKey($event->id)),
            'attendance' => ['attended' => (clone $active)->whereNotNull('attended_at')->count(), 'total' => $active->count()],
            'recent' => AttendanceRecordResource::collection($recent)->resolve($request),
            'dataVersion' => Doorbell::dataVersion($event->id),
        ]);
    }

    private function respond(Request $request, StageState $state): JsonResponse
    {
        return response()->json(['stageState' => (new StageStateResource($state))->resolve($request)]);
    }
}
