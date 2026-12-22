<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\ActivityCategory;
use App\Enums\PrizeStatus;
use App\Models\Event;
use App\Models\Prize;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

/** Loads prize categories from a JSON file (the fixture, or the old `pim_event_state.json`). */
final class PrizeImportService
{
    public function __construct(private readonly ActivityLogger $logger) {}

    /**
     * @param  list<array<string, mixed>>  $rows  snake_case prize columns
     * @return int number of prizes created
     */
    public function import(Event $event, array $rows, bool $replace = false): int
    {
        return DB::transaction(function () use ($event, $rows, $replace): int {
            if ($replace) {
                Prize::query()->where('event_id', $event->id)->delete();
            } elseif ($event->prizes()->exists()) {
                return 0; // never mix imported prizes into an event that already has its own
            }

            foreach (array_values($rows) as $i => $row) {
                Prize::create([
                    'event_id' => $event->id,
                    'tier_name' => $row['tier_name'],
                    'product_name' => $row['product_name'],
                    'description' => $row['description'] ?? '',
                    'quota' => $row['quota'],
                    'image_url' => $row['image_url'] ?? null,
                    'list_image_url' => $row['list_image_url'] ?? null,
                    'svg_key' => $row['svg_key'] ?? null,
                    'sort_order' => $row['sort_order'] ?? $i + 1,
                    'card_theme' => $row['card_theme'] ?? 'ROYAL_BLUE',
                    'animation_preset' => $row['animation_preset'] ?? 'CINEMATIC',
                    'draw_style' => $row['draw_style'] ?? 'REEL',
                    'box_style' => $row['box_style'] ?? null,
                    'is_grand_prize' => $row['is_grand_prize'] ?? false,
                    'is_active' => $row['is_active'] ?? true,
                    'status' => PrizeStatus::NotStarted->value,
                ]);
            }

            $this->logger->log($event, ActivityCategory::System, 'Import Hadiah', 'Mengimpor '.count($rows)." kategori hadiah ke \"{$event->name}\".");

            return count($rows);
        });
    }

    /**
     * Reads either a list of snake_case prizes, or the legacy state file (`{state: {prizes: [...camelCase...]}}`).
     *
     * @return list<array<string, mixed>>
     */
    public function readFile(string $path, ?string $legacyEventId = null): array
    {
        if (! is_file($path)) {
            throw new InvalidArgumentException("File tidak ditemukan: {$path}");
        }

        $json = json_decode((string) file_get_contents($path), true, flags: JSON_THROW_ON_ERROR);
        $state = $json['state'] ?? $json;

        if (! isset($state['prizes'])) {
            return $json; // already a list in the fixture format
        }

        return collect($state['prizes'])
            ->when($legacyEventId, fn ($c) => $c->where('eventId', $legacyEventId))
            ->sortBy('order')
            ->map(fn (array $p): array => [
                'tier_name' => $p['tierName'], 'product_name' => $p['productName'], 'description' => $p['description'] ?? '',
                'quota' => $p['quota'], 'image_url' => $p['imageUrl'] ?? null, 'list_image_url' => $p['listImageUrl'] ?? null,
                'svg_key' => $p['svgKey'] ?? null, 'sort_order' => $p['order'], 'card_theme' => $p['cardTheme'],
                'animation_preset' => $p['animationPreset'], 'draw_style' => $p['drawStyle'] ?? 'REEL',
                'box_style' => $p['boxStyle'] ?? null, 'is_grand_prize' => (bool) ($p['isGrandPrize'] ?? false),
                'is_active' => (bool) ($p['active'] ?? true),
            ])->values()->all();
    }
}
