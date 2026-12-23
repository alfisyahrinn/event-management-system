<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Http\Requests\StoreEventRequest;
use App\Http\Requests\UpdateEventRequest;
use App\Models\Event;
use App\Services\EventService;
use App\Services\TownHallResetService;
use App\Support\Toast;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

final class EventController extends Controller
{
    public function __construct(private readonly EventService $events) {}

    public function store(StoreEventRequest $request): RedirectResponse
    {
        $event = $this->events->create($request->payload());

        return back()->with('toast', Toast::success('Acara berhasil dibuat', $event->name));
    }

    public function update(UpdateEventRequest $request, Event $event): RedirectResponse
    {
        $this->events->update($event, $request->payload());

        return back()->with('toast', Toast::success('Perubahan acara disimpan'));
    }

    public function resetTownHall(Request $request, TownHallResetService $reset): RedirectResponse
    {
        $request->validate(['confirm' => ['required', 'in:RESET']]);

        $event = $reset->reset($request->user());

        return back()->with('toast', Toast::success('Data direset', $event
            ? "Hanya tersisa {$event->name}: {$event->prizes()->count()} hadiah, {$event->participants()->count()} peserta."
            : 'Acara tidak terbentuk, periksa log.'));
    }

    public function duplicate(Event $event): RedirectResponse
    {
        $this->events->duplicate($event);

        return back()->with('toast', Toast::success('Konfigurasi acara berhasil diduplikasi'));
    }

    public function activate(Event $event): RedirectResponse
    {
        $this->events->activate($event);

        return back()->with('toast', Toast::success('Acara aktif diperbarui'));
    }

    public function fillDemoData(Event $event): RedirectResponse
    {
        $this->events->fillDemoData($event);

        return back()->with('toast', Toast::success('Data dummy ditambahkan'));
    }
}
