<?php

declare(strict_types=1);

namespace App\Http\Controllers\Live;

use App\Http\Controllers\Controller;
use App\Http\Resources\ParticipantResource;
use App\Models\AttendanceRecord;
use App\Services\AttendanceService;
use App\Support\Toast;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class AttendanceRecordController extends Controller
{
    public function __construct(private readonly AttendanceService $attendance) {}

    /** Removes a check-in (a mistaken scan): the person becomes "not attended" again. */
    public function destroy(Request $request, AttendanceRecord $record): JsonResponse
    {
        $request->attributes->set('pim.show_card_numbers', true);

        $participant = $this->attendance->deleteRecord($record, $request->user());

        return response()->json([
            'participant' => (new ParticipantResource($participant->load('attendance')))->resolve($request),
            'toast' => Toast::success('Riwayat absen dihapus', "{$participant->name} kembali berstatus belum hadir."),
        ]);
    }
}
