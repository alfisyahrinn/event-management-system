<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\ActivityCategory;
use App\Enums\DrawMode;
use App\Enums\DrawResultStatus;
use App\Enums\PrizeStatus;
use App\Exceptions\BusinessRuleException;
use App\Models\DrawResult;
use App\Models\Event;
use App\Models\Prize;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

final class PrizeService
{
    public function __construct(private readonly ActivityLogger $logger) {}

    /**
     * @param  array<string, mixed>  $data  snake_case prize columns
     */
    public function create(Event $event, array $data, ?UploadedFile $image = null): Prize
    {
        return DB::transaction(function () use ($event, $data, $image): Prize {
            $prize = Prize::create([
                ...$this->withImage($data, $image),
                'event_id' => $event->id,
                'sort_order' => $event->prizes()->count() + 1,
                'status' => PrizeStatus::NotStarted->value,
            ]);

            $this->logger->log($event, ActivityCategory::Prize, 'Tambah Hadiah',
                "Menambahkan hadiah {$prize->tier_name} — {$prize->product_name} ({$prize->quota} pemenang).");

            return $prize;
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function update(Prize $prize, array $data, ?UploadedFile $image = null): Prize
    {
        $prize->loadMissing('event');
        if (isset($data['quota'])) {
            $activeWinners = $this->activeOfficialWinners($prize);
            if ((int) $data['quota'] < $activeWinners) {
                throw BusinessRuleException::because("Kuota tidak boleh lebih kecil dari jumlah pemenang aktif ({$activeWinners}).", 'quota');
            }
        }

        return DB::transaction(function () use ($prize, $data, $image): Prize {
            $prize->update($this->withImage($data, $image));

            $this->logger->log($prize->event, ActivityCategory::Prize, 'Edit Hadiah',
                "Memperbarui hadiah {$prize->product_name}.");

            return $prize;
        });
    }

    public function delete(Prize $prize): void
    {
        $prize->loadMissing('event');
        $hasHistory = DrawResult::query()->where('prize_id', $prize->id)->forMode(DrawMode::Official)->exists();
        if ($hasHistory) {
            throw BusinessRuleException::because('Hadiah yang sudah memiliki riwayat pengundian resmi tidak dapat dihapus.');
        }

        DB::transaction(function () use ($prize): void {
            $event = $prize->event;
            $prize->delete(); // rehearsal results of this prize go with it (foreign key cascade)

            $this->logger->log($event, ActivityCategory::Prize, 'Hapus Hadiah', "Menghapus kategori hadiah ({$prize->id}).");
        });
    }

    public function duplicate(Prize $prize): Prize
    {
        $prize->loadMissing('event');

        return DB::transaction(function () use ($prize): Prize {
            $copy = $prize->replicate();
            $copy->tier_name = "{$prize->tier_name} (Salinan)";
            $copy->sort_order = Prize::query()->where('event_id', $prize->event_id)->count() + 1;
            $copy->status = PrizeStatus::NotStarted;
            $copy->save();

            $this->logger->log($prize->event, ActivityCategory::Prize, 'Duplikasi Hadiah',
                "Menduplikasi hadiah {$prize->product_name}.");

            return $copy;
        });
    }

    /** @param  list<int>  $orderedIds */
    public function reorder(Event $event, array $orderedIds): void
    {
        DB::transaction(function () use ($event, $orderedIds): void {
            $own = Prize::query()->where('event_id', $event->id)->whereIn('id', $orderedIds)->pluck('id')->all();

            foreach ($orderedIds as $position => $id) {
                if (in_array($id, $own, true)) {
                    Prize::query()->whereKey($id)->update(['sort_order' => $position + 1]);
                }
            }

            $this->logger->log($event, ActivityCategory::Prize, 'Urutkan Hadiah', 'Memperbarui urutan pengundian hadiah.');
        });
    }

    private function activeOfficialWinners(Prize $prize): int
    {
        return DrawResult::query()
            ->where('prize_id', $prize->id)
            ->forMode(DrawMode::Official)
            ->whereIn('status', DrawResultStatus::values(DrawResultStatus::active()))
            ->count();
    }

    /**
     * An uploaded photo replaces both image fields: it is shown on the stage and in the list.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function withImage(array $data, ?UploadedFile $image): array
    {
        if ($image !== null) {
            $url = Storage::disk('public')->url($image->store('prizes', 'public'));
            $data['image_url'] = $url;
            $data['list_image_url'] = null;
        }

        return $data;
    }
}
