<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Http\Requests\StoreStageTokenRequest;
use App\Http\Resources\StageTokenResource;
use App\Models\StageToken;
use App\Services\EventService;
use App\Services\StageTokenService;
use App\Support\Toast;
use Illuminate\Http\RedirectResponse;

final class StageTokenController extends Controller
{
    public function __construct(
        private readonly StageTokenService $tokens,
        private readonly EventService $events,
    ) {}

    public function store(StoreStageTokenRequest $request): RedirectResponse
    {
        ['token' => $token, 'plain' => $plain] = $this->tokens->create(
            $this->events->active(),
            (string) $request->validated('label'),
            (int) ($request->validated('days_valid') ?? 7),
        );

        return back()
            ->with('toast', Toast::success('Token layar panggung dibuat', "Kode pairing: {$token->pairing_code}"))
            ->with('stageToken', (new StageTokenResource($token, $plain))->resolve($request));
    }

    public function destroy(StageToken $stageToken): RedirectResponse
    {
        $this->tokens->revoke($stageToken);

        return back()->with('toast', Toast::warning('Akses layar dicabut'));
    }
}
