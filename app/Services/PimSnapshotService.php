<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\DrawMode;
use App\Enums\DrawResultStatus;
use App\Enums\Permission;
use App\Enums\UserRole;
use App\Http\Resources\ActivityLogResource;
use App\Http\Resources\AttendanceRecordResource;
use App\Http\Resources\DrawResultResource;
use App\Http\Resources\EventResource;
use App\Http\Resources\ParticipantResource;
use App\Http\Resources\PrizeResource;
use App\Http\Resources\StageStateResource;
use App\Http\Resources\StageTokenResource;
use App\Http\Resources\UserResource;
use App\Models\ActivityLog;
use App\Models\AttendanceRecord;
use App\Models\DrawResult;
use App\Models\Event;
use App\Models\Participant;
use App\Models\StageToken;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;

/**
 * Builds the data the screens read: everything about one event, in the shape the React screens already use.
 * Each table is read with ONE query (relations are eager loaded), so the cost does not grow with the data.
 */
final class PimSnapshotService
{
    private const DISPLAY_ATTENDANCE_LIMIT = 30;

    private const LOG_LIMIT = 600;

    public function __construct(
        private readonly StageService $stage,
        private readonly StageTokenService $tokens,
    ) {}

    /**
     * For a logged-in operator or admin.
     *
     * @return array<string, mixed>
     */
    public function forAdmin(Request $request, User $user, Event $event, bool $withLogs = false, bool $withAccounts = false): array
    {
        $showCards = $user->hasPermission(Permission::ManageParticipants)
            || $user->hasPermission(Permission::ManageAttendance)
            || $user->hasPermission(Permission::ExportCardNumber);

        $request->attributes->set('pim.show_card_numbers', $showCards);

        return [
            ...$this->eventData($request, $event, attendanceLimit: null, withDraw: $user->hasPermission(Permission::ViewDrawData)),
            'currentUser' => (new UserResource($user))->resolve($request),
            'users' => $withAccounts && $user->hasPermission(Permission::ManageUsers)
                ? $this->resolve(UserResource::collection(User::query()->orderBy('id')->get()), $request)
                : [],
            'stageTokens' => $withAccounts && $user->hasPermission(Permission::ManageUsers)
                ? $this->resolve($this->tokenCollection($event), $request)
                : [],
            'activityLogs' => $withLogs && $user->hasPermission(Permission::ViewAudit)
                ? $this->resolve(ActivityLogResource::collection($this->logs($event)), $request)
                : [],
            'permissions' => $user->role->permissionMap(),
        ];
    }

    /**
     * For the big screens. No card numbers, accounts or logs ever leave through here.
     *
     * @return array<string, mixed>
     */
    public function forDisplay(Request $request, Event $event, bool $withDraw = true): array
    {
        $request->attributes->set('pim.show_card_numbers', false);

        return [
            ...$this->eventData($request, $event, attendanceLimit: self::DISPLAY_ATTENDANCE_LIMIT, withDraw: $withDraw),
            'currentUser' => null,
            'users' => [],
            'stageTokens' => [],
            'activityLogs' => [],
            'permissions' => UserRole::StageDisplay->permissionMap(),
        ];
    }

    /** @return array<string, mixed> */
    private function eventData(Request $request, Event $event, ?int $attendanceLimit, bool $withDraw = true): array
    {
        $stageState = $this->stage->ensureFor($event);

        $results = DrawResult::query()->where('event_id', $event->id)->orderBy('draw_order')->get();
        $official = $results->filter(fn (DrawResult $r): bool => $r->mode === DrawMode::Official)->values();
        $simulation = $results->filter(fn (DrawResult $r): bool => $r->mode === DrawMode::Simulation)->values();

        return [
            'version' => 1,
            'events' => $this->resolve(EventResource::collection(
                Event::query()->withCount([
                    'participants' => fn ($q) => $q->where('is_simulation', false),
                    'prizes',
                    'drawResults as winners_count' => fn ($q) => $q->where('mode', DrawMode::Official->value)
                        ->whereIn('status', DrawResultStatus::values(DrawResultStatus::active())),
                ])->orderBy('id')->get(),
            ), $request),
            'activeEventId' => (string) $event->id,
            'participants' => $this->resolve(ParticipantResource::collection(
                Participant::query()->where('event_id', $event->id)->inPool(DrawMode::Official)
                    ->with('attendance')->orderBy('no')->get(),
            ), $request),
            'simulationParticipants' => $this->resolve(ParticipantResource::collection(
                Participant::query()->where('event_id', $event->id)->inPool(DrawMode::Simulation)->orderBy('no')->get(),
            ), $request),
            'prizes' => $this->resolve(PrizeResource::collection($event->prizes()->get()), $request),
            // the entrance monitor and the attendance desk never receive who won
            'drawResults' => $withDraw ? $this->resolve(DrawResultResource::collection($official), $request) : [],
            'simulationResults' => $withDraw ? $this->resolve(DrawResultResource::collection($simulation), $request) : [],
            'attendanceRecords' => $this->resolve(AttendanceRecordResource::collection(
                AttendanceRecord::query()->where('event_id', $event->id)->with('participant')
                    ->orderByDesc('checked_in_at')->when($attendanceLimit, fn ($q, int $n) => $q->limit($n))->get(),
            ), $request),
            'lastScan' => Cache::get(AttendanceService::lastScanKey($event->id)),
            'activeDrawMode' => $stageState->mode->value,
            'stageState' => (new StageStateResource($stageState))->resolve($request),
            'connectedStages' => $this->tokens->connected($event)->map(fn ($h): array => [
                'tabId' => $h->tab_id,
                'eventId' => (string) $h->event_id,
                'label' => $h->label,
                'lastSeen' => $h->last_seen_at->getTimestampMs(),
            ])->values()->all(),
            'dataVersion' => Doorbell::dataVersion($event->id),
            'lastSyncedAt' => now()->toIso8601ZuluString(),
        ];
    }

    /** @return Collection<int, ActivityLog> */
    private function logs(Event $event): Collection
    {
        return ActivityLog::query()
            ->where(fn ($q) => $q->where('event_id', $event->id)->orWhereNull('event_id'))
            ->orderByDesc('id')
            ->limit(self::LOG_LIMIT)
            ->get();
    }

    private function tokenCollection(Event $event): AnonymousResourceCollection
    {
        return StageTokenResource::collection(
            StageToken::query()->where('event_id', $event->id)->orderByDesc('id')->get(),
        );
    }

    /**
     * @param  AnonymousResourceCollection<JsonResource>  $collection
     * @return list<array<string, mixed>>
     */
    private function resolve($collection, Request $request): array
    {
        return array_values($collection->resolve($request));
    }
}
