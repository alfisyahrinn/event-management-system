<?php

declare(strict_types=1);

namespace App\Http\Controllers\Live;

use App\Enums\PrizeClaimStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Live\ClaimRequest;
use App\Http\Requests\Live\ReasonRequest;
use App\Http\Resources\DrawResultResource;
use App\Http\Resources\PrizeResource;
use App\Http\Resources\StageStateResource;
use App\Models\DrawResult;
use App\Models\StageState;
use App\Services\WinnerService;
use App\Support\Toast;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class WinnerController extends Controller
{
    public function __construct(private readonly WinnerService $winners) {}

    public function confirm(Request $request, DrawResult $result): JsonResponse
    {
        return $this->respond($request, $this->winners->confirm($result, $request->user()), Toast::success('Pemenang dikonfirmasi'));
    }

    public function disqualify(ReasonRequest $request, DrawResult $result): JsonResponse
    {
        $updated = $this->winners->disqualify($result, $request->validated('reason'), $request->user());

        return $this->respond($request, $updated, Toast::warning('Pemenang digugurkan', 'Slot kartu kembali tersedia untuk diundi ulang.'));
    }

    public function cancel(ReasonRequest $request, DrawResult $result): JsonResponse
    {
        $updated = $this->winners->cancelAndReturn($result, $request->validated('reason'), $request->user());

        return $this->respond($request, $updated, Toast::info('Kemenangan dibatalkan', 'Peserta dikembalikan ke pool undian.'));
    }

    public function claim(ClaimRequest $request, DrawResult $result): JsonResponse
    {
        $updated = $this->winners->updateClaim(
            $result,
            PrizeClaimStatus::from($request->validated('claim_status')),
            $request->validated('claim_note'),
            $request->user(),
        );

        return $this->respond($request, $updated, Toast::success('Status pengambilan diperbarui'));
    }

    /** @param  array{tone: string, title: string, message: ?string}  $toast */
    private function respond(Request $request, DrawResult $result, array $toast): JsonResponse
    {
        $result->load('prize');
        $state = StageState::query()->where('event_id', $result->event_id)->firstOrFail();

        return response()->json([
            'result' => (new DrawResultResource($result))->resolve($request),
            'prize' => (new PrizeResource($result->prize))->resolve($request),
            'stageState' => (new StageStateResource($state))->resolve($request),
            'toast' => $toast,
        ]);
    }
}
