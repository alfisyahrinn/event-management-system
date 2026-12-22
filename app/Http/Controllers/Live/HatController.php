<?php

declare(strict_types=1);

namespace App\Http\Controllers\Live;

use App\Http\Controllers\Controller;
use App\Http\Resources\AttendanceRecordResource;
use App\Models\Participant;
use App\Services\AttendanceService;
use App\Support\Toast;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class HatController extends Controller
{
    public function __construct(private readonly AttendanceService $attendance) {}

    public function __invoke(Request $request, Participant $participant): JsonResponse
    {
        $record = $this->attendance->confirmHat($participant)->load('participant');
        $request->attributes->set('pim.show_card_numbers', true);

        return response()->json([
            'record' => (new AttendanceRecordResource($record))->resolve($request),
            'toast' => Toast::success('Topi TKO dikonfirmasi diserahkan'),
        ]);
    }
}
