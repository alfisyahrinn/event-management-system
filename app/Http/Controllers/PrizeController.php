<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Http\Requests\PrizeRequest;
use App\Http\Requests\ReorderPrizesRequest;
use App\Models\Prize;
use App\Services\EventService;
use App\Services\PrizeService;
use App\Support\Toast;
use Illuminate\Http\RedirectResponse;

final class PrizeController extends Controller
{
    public function __construct(
        private readonly PrizeService $prizes,
        private readonly EventService $events,
    ) {}

    public function store(PrizeRequest $request): RedirectResponse
    {
        $prize = $this->prizes->create($this->events->active(), $request->payload(), $request->file('image'));

        return back()->with('toast', Toast::success('Hadiah ditambahkan', "{$prize->tier_name} · {$prize->product_name}"));
    }

    public function update(PrizeRequest $request, Prize $prize): RedirectResponse
    {
        $this->prizes->update($prize, $request->payload(), $request->file('image'));

        return back()->with('toast', Toast::success('Hadiah diperbarui'));
    }

    public function destroy(Prize $prize): RedirectResponse
    {
        $this->prizes->delete($prize);

        return back()->with('toast', Toast::success('Hadiah dihapus'));
    }

    public function duplicate(Prize $prize): RedirectResponse
    {
        $this->prizes->duplicate($prize);

        return back()->with('toast', Toast::success('Hadiah diduplikasi'));
    }

    public function reorder(ReorderPrizesRequest $request): RedirectResponse
    {
        $this->prizes->reorder($this->events->active(), array_map('intval', $request->validated('ids')));

        return back();
    }
}
