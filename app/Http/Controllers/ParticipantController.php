<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Enums\ParticipantCategory;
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
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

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
        $data = $request->validate([
            'category' => ['nullable', Rule::in(['ALL', ...array_column(ParticipantCategory::cases(), 'value')])],
            'confirm' => ['required', 'string'],
        ]);
        $category = ($data['category'] ?? 'ALL') === 'ALL' ? null : ParticipantCategory::from($data['category']);

        // the typed phrase names what is deleted: HAPUS SEMUA, HAPUS TKO, HAPUS TKNO, HAPUS MAGANG
        $phrase = $category === null ? 'HAPUS SEMUA' : 'HAPUS '.$category->value;
        if ($data['confirm'] !== $phrase) {
            throw ValidationException::withMessages(['confirm' => "Ketik persis: {$phrase}"]);
        }

        $event = $this->events->active();
        $gone = $this->participants->deleteAll($event, $category);
        Cache::forget(AttendanceService::lastScanKey($event->id));
        app(Doorbell::class)->data($event->id, 'participants');

        $what = $category === null ? 'Semua peserta' : "Peserta {$category->value}";

        return back()->with('toast', Toast::success("{$what} dihapus", "{$gone['participants']} peserta dan {$gone['checkIns']} catatan absen. Silakan import ulang."));
    }

    /** Fast action: only the TKNO on the Lucky Draw = YA list are eligible (no check-in needed), the other TKNO are not. */
    public function eligibleTkno(): RedirectResponse
    {
        $event = $this->events->active();
        $r = $this->participants->applyTknoEligibleList($event);
        app(Doorbell::class)->data($event->id, 'participants');

        return back()->with('toast', Toast::success('TKNO eligible diperbarui', "{$r['eligible']} eligible, {$r['notEligible']} tidak eligible, {$r['missing']} badge di daftar belum ada di data peserta."));
    }

    public function bulk(BulkParticipantRequest $request): RedirectResponse
    {
        $count = $this->participants->bulkSetActive($this->events->active(), $request->validated('ids'), $request->boolean('active'));

        return back()->with('toast', Toast::success("{$count} peserta diperbarui"));
    }
}
