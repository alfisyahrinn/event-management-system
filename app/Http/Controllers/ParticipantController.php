<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Http\Requests\BulkParticipantRequest;
use App\Http\Requests\StoreParticipantRequest;
use App\Http\Requests\UpdateParticipantRequest;
use App\Models\Participant;
use App\Services\AttendanceService;
use App\Services\Doorbell;
use App\Services\EventService;
use App\Services\ParticipantService;
use App\Support\Toast;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

final class ParticipantController extends Controller
{
    public function __construct(
        private readonly ParticipantService $participants,
        private readonly EventService $events,
    ) {}

    public function store(StoreParticipantRequest $request): RedirectResponse
    {
        $participant = $this->participants->create($this->events->active(), $request->validated());

        return back()->with('toast', Toast::success('Peserta ditambahkan', "{$participant->name} · {$participant->badge}"));
    }

    public function update(UpdateParticipantRequest $request, Participant $participant): RedirectResponse
    {
        $this->participants->update($participant, $request->validated());

        return back()->with('toast', Toast::success('Data peserta diperbarui'));
    }

    public function toggle(Participant $participant): RedirectResponse
    {
        $this->participants->toggleActive($participant);

        return back();
    }

    public function destroy(Participant $participant): RedirectResponse
    {
        $this->participants->delete($participant);

        return back()->with('toast', Toast::success('Peserta berhasil dihapus'));
    }

    public function destroyAll(Request $request): RedirectResponse
    {
        $request->validate(['confirm' => ['required', 'in:HAPUS SEMUA']]);

        $event = $this->events->active();
        $gone = $this->participants->deleteAll($event);
        Cache::forget(AttendanceService::lastScanKey($event->id));
        app(Doorbell::class)->data($event->id, 'participants');

        return back()->with('toast', Toast::success('Semua peserta dihapus', "{$gone['participants']} peserta dan {$gone['checkIns']} catatan absen. Silakan import ulang."));
    }

    public function bulk(BulkParticipantRequest $request): RedirectResponse
    {
        $count = $this->participants->bulkSetActive($this->events->active(), $request->validated('ids'), $request->boolean('active'));

        return back()->with('toast', Toast::success("{$count} peserta diperbarui"));
    }
}
