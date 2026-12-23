<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\ActivityCategory;
use App\Enums\DrawMode;
use App\Exceptions\BusinessRuleException;
use App\Models\DrawResult;
use App\Models\Event;
use App\Models\Participant;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;

final class ParticipantService
{
    public function __construct(private readonly ActivityLogger $logger) {}

    /**
     * @param  array{name: string, badge: string, unit_kerja: string, card_number?: ?string, category: string, is_active?: bool}  $data
     */
    public function create(Event $event, array $data): Participant
    {
        $badge = trim($data['badge']);
        $card = $this->cleanCard($data['card_number'] ?? null);

        $this->assertUnique($event->id, $badge, $card, null);

        try {
            return DB::transaction(function () use ($event, $data, $badge, $card): Participant {
                $participant = Participant::create([
                    'event_id' => $event->id,
                    'is_simulation' => false,
                    'no' => Participant::query()->where('event_id', $event->id)->inPool(DrawMode::Official)->count() + 1,
                    'name' => trim($data['name']),
                    'badge' => $badge,
                    'unit_kerja' => trim($data['unit_kerja']),
                    'card_number' => $card,
                    'category' => $data['category'],
                    'is_active' => $data['is_active'] ?? true,
                ]);

                $this->logger->log($event, ActivityCategory::Participant, 'Tambah Peserta',
                    "Menambahkan peserta {$participant->name} (Badge {$badge}).");

                return $participant;
            });
        } catch (UniqueConstraintViolationException) {
            // Another desk saved the same badge/card a moment ago.
            throw BusinessRuleException::because("Badge {$badge} atau nomor kartu sudah terdaftar pada acara ini.");
        }
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function update(Participant $participant, array $data): Participant
    {
        $participant->loadMissing('event');
        $badge = array_key_exists('badge', $data) ? trim((string) $data['badge']) : $participant->badge;
        $card = array_key_exists('card_number', $data) ? $this->cleanCard($data['card_number']) : $participant->card_number;

        $this->assertUnique($participant->event_id, $badge, $card, $participant->id, update: true);

        try {
            return DB::transaction(function () use ($participant, $data, $badge, $card): Participant {
                $participant->fill([...$data, 'badge' => $badge, 'card_number' => $card])->save();

                $this->logger->log($participant->event, ActivityCategory::Participant, 'Edit Peserta',
                    "Memperbarui data peserta {$participant->name} ({$badge}).");

                return $participant;
            });
        } catch (UniqueConstraintViolationException) {
            throw BusinessRuleException::because("Badge {$badge} atau nomor kartu sudah digunakan peserta lain.");
        }
    }

    public function toggleActive(Participant $participant): Participant
    {
        $participant->loadMissing('event');

        return DB::transaction(function () use ($participant): Participant {
            $wasActive = $participant->is_active;
            $participant->update(['is_active' => ! $wasActive]);

            $this->logger->log($participant->event, ActivityCategory::Participant,
                $wasActive ? 'Nonaktifkan Peserta' : 'Aktifkan Peserta',
                "{$participant->name} (Badge {$participant->badge}) diubah menjadi ".($wasActive ? 'Nonaktif' : 'Aktif').'.');

            return $participant;
        });
    }

    public function delete(Participant $participant): void
    {
        $participant->loadMissing('event');
        $inOfficialDraw = DrawResult::query()
            ->where('participant_id', $participant->id)
            ->forMode(DrawMode::Official)
            ->exists();

        if ($inOfficialDraw) {
            throw BusinessRuleException::because(
                'Peserta sudah tercatat dalam pengundian resmi sehingga tidak boleh dihapus permanen. Gunakan opsi Nonaktifkan.',
            );
        }

        DB::transaction(function () use ($participant): void {
            $participant->delete();

            $this->logger->log($participant->event, ActivityCategory::Participant, 'Hapus Peserta',
                "Menghapus peserta {$participant->name}.");
        });
    }

    /** @param  list<int>  $ids */
    public function bulkSetActive(Event $event, array $ids, bool $active): int
    {
        return DB::transaction(function () use ($event, $ids, $active): int {
            $count = Participant::query()
                ->where('event_id', $event->id)
                ->inPool(DrawMode::Official)
                ->whereIn('id', $ids)
                ->update(['is_active' => $active]);

            $this->logger->log($event, ActivityCategory::Participant, 'Aksi Massal',
                "Mengubah status {$count} peserta menjadi ".($active ? 'Aktif' : 'Nonaktif').'.');

            return $count;
        });
    }

    private function cleanCard(?string $card): ?string
    {
        $card = trim((string) $card);

        return $card === '' ? null : $card;
    }

    private function assertUnique(int $eventId, string $badge, ?string $card, ?int $exceptId, bool $update = false): void
    {
        $others = Participant::query()
            ->where('event_id', $eventId)
            ->inPool(DrawMode::Official)
            ->when($exceptId !== null, fn ($q) => $q->where('id', '!=', $exceptId));

        if ((clone $others)->where('badge', $badge)->exists()) {
            throw BusinessRuleException::because($update
                ? "Badge {$badge} sudah digunakan peserta lain."
                : "Badge {$badge} sudah terdaftar pada acara ini.", 'badge');
        }

        if ($card !== null && (clone $others)->where('card_number', $card)->exists()) {
            throw BusinessRuleException::because("Card Number {$card} sudah digunakan peserta lain.", 'card_number');
        }
    }

    /**
     * Removes every real participant of the event (simulation people stay), together with their check-ins.
     * Refused once anybody has been drawn: results must keep pointing at a person.
     *
     * @return array{participants: int, checkIns: int}
     */
    public function deleteAll(Event $event): array
    {
        return DB::transaction(function () use ($event): array {
            if (DrawResult::query()->where('event_id', $event->id)->forMode(DrawMode::Official)->exists()) {
                throw BusinessRuleException::because('Sudah ada hasil undian resmi. Reset hasil undian dulu sebelum menghapus semua peserta.');
            }

            $people = Participant::query()->where('event_id', $event->id)->inPool(DrawMode::Official);
            $checkIns = $event->attendanceRecords()->count();
            $count = $people->count();
            $people->delete(); // check-ins go with them (foreign key cascade)

            $this->logger->log($event, ActivityCategory::Participant, 'Hapus Semua Peserta',
                "Menghapus {$count} peserta dan {$checkIns} catatan absen dari \"{$event->name}\".");

            return ['participants' => $count, 'checkIns' => $checkIns];
        });
    }
}
