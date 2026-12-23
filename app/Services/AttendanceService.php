<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\ActivityCategory;
use App\Enums\DrawMode;
use App\Enums\DrawResultStatus;
use App\Enums\ParticipantCategory;
use App\Exceptions\BusinessRuleException;
use App\Models\AttendanceRecord;
use App\Models\DrawResult;
use App\Models\Event;
use App\Models\Participant;
use App\Models\User;
use App\Support\ScanResult;
use App\Support\TknoEligibleList;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/** RFID check-in and hat handover. Safe when several desks scan at once. */
final class AttendanceService
{
    public function __construct(
        private readonly ActivityLogger $logger,
        private readonly Doorbell $doorbell,
    ) {}

    public function scan(Event $event, string $cardNumber, string $deskName, User $operator): ScanResult
    {
        $card = trim($cardNumber);

        $result = DB::transaction(function () use ($event, $card, $deskName, $operator): ScanResult {
            // The row lock serialises two scans of the same card; the unique index is the second safety net.
            $participant = $card === '' ? null : $this->findByCard($event, $card);

            if ($participant === null) {
                return ScanResult::notFound('Kartu '.($card === '' ? '(kosong)' : $card).' tidak terdaftar pada acara aktif.');
            }

            if ($participant->attended_at !== null || $participant->attendance !== null) {
                return ScanResult::duplicate($participant, $participant->attendance);
            }

            try {
                $record = $this->checkIn($event, $participant, $deskName, $operator);
            } catch (UniqueConstraintViolationException) {
                return ScanResult::duplicate($participant->refresh()->load('attendance'), null);
            }

            return ScanResult::success($participant, $record);
        });

        // Every outcome is shown on the front-of-house monitor (not only successes), so the screens must refresh for all of them.
        Cache::put(self::lastScanKey($event->id), $result->publicSummary(), now()->addHours(12));
        $this->doorbell->data($event->id, 'attendance');

        return $result;
    }

    public static function lastScanKey(int $eventId): string
    {
        return "pim:last-scan:{$eventId}";
    }

    /**
     * Spreadsheets drop the leading zero of card numbers (0491772648 -> 491772648), while the reader sends all digits.
     * An exact match wins; otherwise cards are compared without their leading zeros.
     */
    private function findByCard(Event $event, string $card): ?Participant
    {
        $base = fn () => Participant::query()->where('event_id', $event->id)->inPool(DrawMode::Official)->lockForUpdate()->with('attendance');

        $exact = $base()->where('card_number', $card)->first();
        if ($exact !== null) {
            return $exact;
        }

        $bare = ltrim($card, '0');

        return $bare === '' ? null : $base()->whereRaw("TRIM(LEADING '0' FROM card_number) = ?", [$bare])->first();
    }

    /** Deletes a check-in. Refused once the person has been drawn, because eligibility (and a fair draw) depended on it. */
    public function deleteRecord(AttendanceRecord $record, User $actor): Participant
    {
        $participant = DB::transaction(function () use ($record, $actor): Participant {
            $participant = Participant::query()->lockForUpdate()->findOrFail($record->participant_id);

            $drawn = DrawResult::query()->where('participant_id', $participant->id)->forMode(DrawMode::Official)
                ->whereIn('status', DrawResultStatus::values(DrawResultStatus::blocking()))->exists();
            if ($drawn) {
                throw BusinessRuleException::because('Peserta ini sudah masuk undian, riwayat absennya tidak bisa dihapus.');
            }

            $event = Event::query()->find($record->event_id);
            $record->delete();
            $participant->update(['attended_at' => null]);

            $this->logger->log($event, ActivityCategory::Attendance, 'Hapus Riwayat Absen',
                "Riwayat absen {$participant->name} (Badge {$participant->badge}) dihapus.", actor: $actor);

            return $participant;
        });

        $this->doorbell->data($participant->event_id, 'attendance');

        return $participant;
    }

    /** Marks a TKO participant's hat as handed over (or, with $distributed = false, as not collected after all). */
    public function confirmHat(Participant $participant, bool $distributed = true): AttendanceRecord
    {
        return DB::transaction(function () use ($participant, $distributed): AttendanceRecord {
            $record = AttendanceRecord::query()->where('participant_id', $participant->id)->lockForUpdate()->first();

            if ($record === null) {
                throw BusinessRuleException::because('Peserta belum melakukan absensi.');
            }
            if ($participant->category !== ParticipantCategory::Tko) {
                throw BusinessRuleException::because('Hanya peserta TKO yang berhak mendapatkan topi.');
            }
            if ($distributed && $record->hat_distributed_at === null) {
                $record->update(['hat_distributed_at' => now()]);

                $this->logger->log($participant->event()->first(), ActivityCategory::Attendance, 'Penyerahan Topi TKO',
                    "Topi diserahkan kepada {$participant->name} (Badge {$participant->badge}).");
            } elseif (! $distributed && $record->hat_distributed_at !== null) {
                $record->update(['hat_distributed_at' => null]);

                $this->logger->log($participant->event()->first(), ActivityCategory::Attendance, 'Penyerahan Topi TKO Dibatalkan',
                    "Topi {$participant->name} (Badge {$participant->badge}) kembali berstatus belum diambil.");
            }

            return $record;
        });
    }

    private function checkIn(Event $event, Participant $participant, string $deskName, User $operator): AttendanceRecord
    {
        $now = now();

        $record = AttendanceRecord::create([
            'event_id' => $event->id,
            'participant_id' => $participant->id,
            'checked_in_at' => $now,
            'desk_name' => $deskName,
            'operator_name' => $operator->name,
            'hat_eligible' => $participant->category === ParticipantCategory::Tko,
        ]);
        // a TKNO on the Lucky Draw = YA list becomes eligible by checking in
        $participant->update(['attended_at' => $now] + (TknoEligibleList::includes($participant) ? ['is_active' => true] : []));

        $this->logger->log($event, ActivityCategory::Attendance, 'Scan RFID Hadir',
            "{$participant->name} ({$participant->badge}, {$participant->category->value}) berhasil check-in RFID.", actor: $operator);

        return $record;
    }
}
