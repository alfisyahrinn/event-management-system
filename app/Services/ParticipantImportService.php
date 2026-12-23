<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\ActivityCategory;
use App\Enums\DrawMode;
use App\Models\Event;
use App\Models\Participant;
use Illuminate\Support\Facades\DB;

/** Imports participants parsed from an Excel sheet (the browser already read the file). */
final class ParticipantImportService
{
    public function __construct(private readonly ActivityLogger $logger) {}

    /**
     * @param  list<array{name: string, badge: string, unit_kerja: string, card_number?: ?string, category: string, eligible?: ?bool}>  $rows
     * @param  'SKIP'|'UPDATE'  $strategy
     * @return array{inserted: int, updated: int, skipped: int}
     */
    public function import(Event $event, array $rows, string $strategy): array
    {
        return DB::transaction(function () use ($event, $rows, $strategy): array {
            // One query for everything that already exists: no lookup per row.
            $byBadge = Participant::query()->where('event_id', $event->id)->inPool(DrawMode::Official)
                ->get()->keyBy('badge');
            $takenCards = $byBadge->pluck('badge', 'card_number')->filter(fn ($b, $c) => $c !== '' && $c !== null)->all();

            $nextNo = $byBadge->count();
            $inserted = $updated = $skipped = 0;
            $newRows = [];
            $now = now();

            foreach ($rows as $row) {
                $badge = trim($row['badge']);
                $card = trim((string) ($row['card_number'] ?? ''));
                $card = $card === '' ? null : $card;
                $existing = $byBadge->get($badge);

                // A card number can belong to one person only; a clashing row is skipped, not the whole import.
                if ($card !== null && isset($takenCards[$card]) && $takenCards[$card] !== $badge) {
                    $skipped++;

                    continue;
                }

                if ($existing !== null) {
                    if ($strategy === 'UPDATE') {
                        $existing->update([
                            'name' => trim($row['name']),
                            'unit_kerja' => trim($row['unit_kerja']),
                            'card_number' => $card,
                            'category' => $row['category'],
                            // "Eligible" is the participant's active flag; only touched when the file has that column
                            ...(isset($row['eligible']) ? ['is_active' => (bool) $row['eligible']] : []),
                        ]);
                        $updated++;
                    } else {
                        $skipped++;
                    }
                } else {
                    $newRows[] = [
                        'event_id' => $event->id,
                        'is_simulation' => false,
                        'no' => ++$nextNo,
                        'name' => trim($row['name']),
                        'badge' => $badge,
                        'unit_kerja' => trim($row['unit_kerja']),
                        'card_number' => $card,
                        'category' => $row['category'],
                        'is_active' => (bool) ($row['eligible'] ?? true),
                        'created_at' => $now,
                        'updated_at' => $now,
                    ];
                    $byBadge->put($badge, new Participant(['badge' => $badge])); // a repeated badge in the file counts as existing
                    $inserted++;
                }

                if ($card !== null) {
                    $takenCards[$card] = $badge;
                }
            }

            foreach (array_chunk($newRows, 500) as $chunk) {
                Participant::insert($chunk);
            }

            $this->logger->log($event, ActivityCategory::Participant, 'Import Excel Peserta',
                "Import selesai: {$inserted} baru, {$updated} diperbarui, {$skipped} dilewati.");

            return ['inserted' => $inserted, 'updated' => $updated, 'skipped' => $skipped];
        });
    }
}
