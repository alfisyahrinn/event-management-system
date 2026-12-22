<?php

declare(strict_types=1);

namespace App\Http\Controllers\Live;

use App\Http\Controllers\Controller;
use App\Http\Requests\Live\ScanRequest;
use App\Http\Resources\AttendanceRecordResource;
use App\Http\Resources\ParticipantResource;
use App\Models\Event;
use App\Services\AttendanceService;
use Illuminate\Http\JsonResponse;

final class AttendanceScanController extends Controller
{
    public function __construct(private readonly AttendanceService $attendance) {}

    public function __invoke(ScanRequest $request, Event $event): JsonResponse
    {
        $request->attributes->set('pim.show_card_numbers', true);

        $result = $this->attendance->scan($event, (string) $request->validated('card_number'), $request->deskName(), $request->user());

        $participant = $result->participant?->loadMissing('attendance');
        $record = $result->record?->loadMissing('participant');

        return response()->json([
            'outcome' => $result->outcome,
            'message' => $result->message,
            'participant' => $participant ? (new ParticipantResource($participant))->resolve($request) : null,
            'record' => $record ? (new AttendanceRecordResource($record))->resolve($request) : null,
        ]);
    }
}
