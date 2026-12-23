<?php

declare(strict_types=1);

namespace App\Support;

use App\Enums\ParticipantCategory;
use App\Models\AttendanceRecord;
use App\Models\Participant;
use Illuminate\Support\Str;

/** Outcome of one RFID scan, in the same shape the attendance screen already understands. */
final readonly class ScanResult
{
    public const SUCCESS_TKO = 'SUCCESS_TKO';

    public const SUCCESS_TKNO = 'SUCCESS_TKNO';

    public const DUPLICATE = 'DUPLICATE';

    public const NOT_FOUND = 'NOT_FOUND';

    private function __construct(
        public string $outcome,
        public string $message,
        public ?Participant $participant = null,
        public ?AttendanceRecord $record = null,
    ) {}

    public static function success(Participant $participant, AttendanceRecord $record): self
    {
        $tko = $participant->category === ParticipantCategory::Tko;

        return new self(
            $tko ? self::SUCCESS_TKO : self::SUCCESS_TKNO,
            $tko ? 'BERHAK MENDAPATKAN TOPI' : 'TIDAK MENDAPATKAN TOPI',
            $participant,
            $record,
        );
    }

    public static function duplicate(Participant $participant, ?AttendanceRecord $record): self
    {
        return new self(self::DUPLICATE, 'SUDAH MELAKUKAN ABSENSI', $participant, $record);
    }

    public static function notFound(string $message): self
    {
        return new self(self::NOT_FOUND, $message);
    }

    /**
     * What the public monitor may show about this scan: no card number, ever.
     *
     * @return array<string, mixed>
     */
    public function publicSummary(): array
    {
        return [
            'id' => (string) Str::uuid(),
            'outcome' => $this->outcome,
            'message' => $this->outcome === self::NOT_FOUND ? 'KARTU TIDAK TERDAFTAR' : $this->message,
            'name' => $this->participant?->name,
            'badge' => $this->participant?->badge,
            'unitKerja' => $this->participant?->unit_kerja,
            'category' => $this->participant?->category->value,
            'hatEligible' => $this->outcome === self::SUCCESS_TKO,
            'at' => now()->toIso8601ZuluString(),
        ];
    }

    public function isSuccess(): bool
    {
        return $this->outcome === self::SUCCESS_TKO || $this->outcome === self::SUCCESS_TKNO;
    }
}
