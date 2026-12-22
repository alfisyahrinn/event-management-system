<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\ActivityCategory;
use App\Enums\DrawMode;
use App\Enums\PrizeStatus;
use App\Exceptions\BusinessRuleException;
use App\Models\AttendanceRecord;
use App\Models\Event;
use App\Models\Participant;
use App\Models\Prize;
use App\Support\DemoData;
use App\Support\EventSettings;
use Illuminate\Support\Facades\DB;

final class EventService
{
    public function __construct(
        private readonly ActivityLogger $logger,
        private readonly StageService $stage,
    ) {}

    /** The event every admin screen works on. Falls back to the first event so the app never has "no event". */
    public function active(): Event
    {
        return Event::query()->where('is_active', true)->first()
            ?? Event::query()->orderBy('id')->firstOrFail();
    }

    /**
     * @param  array<string, mixed>  $data  snake_case event columns
     */
    public function create(array $data): Event
    {
        return DB::transaction(function () use ($data): Event {
            $event = Event::create([
                ...$data,
                'is_active' => false,
                'config_locked' => false,
                'settings' => EventSettings::defaults(),
            ]);

            $this->addPrizes($event, DemoData::defaultPrizes());
            $this->stage->ensureFor($event);

            $this->logger->log($event, ActivityCategory::Event, 'Tambah Acara', "Membuat acara baru \"{$event->name}\".");

            return $event;
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function update(Event $event, array $data): Event
    {
        return DB::transaction(function () use ($event, $data): Event {
            $event->update($data);

            $this->logger->log($event, ActivityCategory::Event, 'Ubah Acara', "Memperbarui data acara ({$event->name}).");

            return $event;
        });
    }

    /** Settings are edited as one object; unknown keys are kept so newer screens do not lose data. */
    public function updateSettings(Event $event, array $settings): Event
    {
        $event->update(['settings' => EventSettings::merge([...($event->settings ?? []), ...$settings])]);
        $this->logger->log($event, ActivityCategory::Settings, 'Ubah Pengaturan', 'Memperbarui konfigurasi acara aktif.');

        return $event;
    }

    /**
     * Saves the sound settings (mute, volumes) that every screen of this event shares.
     *
     * @param  array<string, bool|int>  $audio
     */
    public function updateAudio(Event $event, array $audio): Event
    {
        $settings = EventSettings::merge($event->settings);
        $settings['audio'] = [...$settings['audio'], ...$audio];
        $event->update(['settings' => $settings]);

        return $event;
    }

    /** Copies the setup (settings and prizes) of an event into a new draft. Participants and results are not copied. */
    public function duplicate(Event $source): Event
    {
        return DB::transaction(function () use ($source): Event {
            $copy = $source->replicate(['active_marker']); // generated column cannot be written
            $copy->name = "{$source->name} (Salinan)";
            $copy->is_active = false;
            $copy->status = 'DRAFT';
            $copy->save();

            foreach ($source->prizes()->get() as $prize) {
                $clone = $prize->replicate();
                $clone->event_id = $copy->id;
                $clone->status = PrizeStatus::NotStarted;
                $clone->save();
            }

            $this->stage->ensureFor($copy);
            $this->logger->log($copy, ActivityCategory::Event, 'Duplikasi Acara', "Menduplikasi konfigurasi \"{$source->name}\".");

            return $copy;
        });
    }

    public function activate(Event $event): Event
    {
        return DB::transaction(function () use ($event): Event {
            // Order matters: the unique marker allows only one active event at a time.
            Event::query()->where('is_active', true)->where('id', '!=', $event->id)->update(['is_active' => false]);
            $event->update(['is_active' => true]);

            $this->stage->resetForActivation($event);
            $this->logger->log($event, ActivityCategory::Event, 'Aktifkan Acara', "Mengaktifkan acara \"{$event->name}\".");

            return $event;
        });
    }

    /** Adds sample participants (and door prizes when the event has none) so a new event can be rehearsed. */
    public function fillDemoData(Event $event): array
    {
        if (Participant::query()->where('event_id', $event->id)->inPool(DrawMode::Official)->exists()) {
            throw BusinessRuleException::because('Acara ini sudah memiliki peserta.');
        }

        return DB::transaction(function () use ($event): array {
            $count = $this->insertSampleParticipants($event, 120, '001', '00091', withAttendance: true);

            $addedPrizes = false;
            if (! $event->prizes()->exists()) {
                $this->addPrizes($event, DemoData::doorPrizes());
                $addedPrizes = true;
            }

            $this->logger->log($event, ActivityCategory::Event, 'Isi Data Dummy',
                "Menambahkan {$count} peserta dummy".($addedPrizes ? ' dan 5 kategori door prize' : '')." ke \"{$event->name}\".");

            return ['participants' => $count, 'prizes' => $addedPrizes];
        });
    }

    /**
     * Bulk-inserts generated participants. Attended ones get their attendance record too, so the
     * dashboard, attendance list and hat list agree with each other.
     */
    public function insertSampleParticipants(
        Event $event,
        int $total,
        string $badgePrefix,
        string $cardPrefix,
        bool $withAttendance,
        bool $simulation = false,
    ): int {
        $now = now();
        $generated = DemoData::participants($total, $badgePrefix, $cardPrefix);

        $rows = array_map(fn (array $p): array => [
            'event_id' => $event->id,
            'is_simulation' => $simulation,
            'no' => $p['no'],
            'name' => $p['name'],
            'badge' => $p['badge'],
            'unit_kerja' => $p['unit_kerja'],
            'card_number' => $p['card_number'],
            'category' => $p['category'],
            'is_active' => true,
            'attended_at' => $p['attended'] ? $now->copy()->subSeconds($p['offset_seconds']) : null,
            'created_at' => $now,
            'updated_at' => $now,
        ], $generated);

        foreach (array_chunk($rows, 500) as $chunk) {
            Participant::insert($chunk);
        }

        if ($withAttendance) {
            $ids = Participant::query()->where('event_id', $event->id)->inPool(
                $simulation ? DrawMode::Simulation : DrawMode::Official,
            )->pluck('id', 'badge');

            $records = [];
            foreach ($generated as $p) {
                if (! $p['attended']) {
                    continue;
                }
                $records[] = [
                    'event_id' => $event->id,
                    'participant_id' => $ids[$p['badge']],
                    'checked_in_at' => $now->copy()->subSeconds($p['offset_seconds']),
                    'desk_name' => 'Meja Registrasi A',
                    'operator_name' => 'Siti Rahma',
                    'hat_eligible' => $p['category'] === 'TKO',
                    'hat_distributed_at' => $p['hat_distributed'] ? $now->copy()->subSeconds($p['offset_seconds'] - 3) : null,
                    'created_at' => $now,
                    'updated_at' => $now,
                ];
            }
            foreach (array_chunk($records, 500) as $chunk) {
                AttendanceRecord::insert($chunk);
            }
        }

        return count($rows);
    }

    /** @param  list<array<string, mixed>>  $templates */
    private function addPrizes(Event $event, array $templates): void
    {
        $order = $event->prizes()->count();

        foreach ($templates as $template) {
            Prize::create([
                ...$template,
                'event_id' => $event->id,
                'sort_order' => ++$order,
                'status' => PrizeStatus::NotStarted->value,
            ]);
        }
    }
}
