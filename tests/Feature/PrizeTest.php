<?php

namespace Tests\Feature;

use App\Models\Prize;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class PrizeTest extends TestCase
{
    use RefreshDatabase;

    private function payload(array $override = []): array
    {
        return ['tier_name' => 'Hadiah 1', 'product_name' => 'Kulkas', 'quota' => 3, ...$override];
    }

    private function draw(int $eventId, Prize $prize, int $slot)
    {
        return $this->postJson("/live/events/{$eventId}/draws", ['prize_id' => $prize->id, 'slot_index' => $slot]);
    }

    public function test_create_appends_with_not_started_status(): void
    {
        $this->signIn();
        $event = $this->activeEvent();
        $this->prize($event);
        $this->prize($event);

        $this->post('/prizes', $this->payload())->assertSessionHas('toast.title', 'Hadiah ditambahkan');

        $prize = Prize::where('product_name', 'Kulkas')->firstOrFail();
        $this->assertSame(3, $prize->sort_order);
        $this->assertSame('BELUM_DIMULAI', $prize->status->value);
        $this->assertSame($event->id, $prize->event_id);
        $this->post('/prizes', $this->payload(['quota' => 0]))->assertSessionHasErrors(['quota' => 'Kuota minimal 1 pemenang.']);
        $this->post('/prizes', $this->payload(['tier_name' => '']))->assertSessionHasErrors('tier_name');
    }

    public function test_quota_cannot_drop_below_active_winners(): void
    {
        $this->signIn();
        $event = $this->activeEvent();
        $prize = $this->prize($event, 3);
        $this->attendees($event, 3);
        $this->draw($event->id, $prize, 0)->assertOk();
        $this->draw($event->id, $prize, 1)->assertOk();

        $this->put("/prizes/{$prize->id}", ['quota' => 1])
            ->assertSessionHasErrors(['quota' => 'Kuota tidak boleh lebih kecil dari jumlah pemenang aktif (2).']);
        $this->assertSame(3, $prize->refresh()->quota);

        $this->put("/prizes/{$prize->id}", ['quota' => 2])->assertSessionHas('toast.title', 'Hadiah diperbarui');
        $this->assertSame(2, $prize->refresh()->quota);
    }

    public function test_delete_is_blocked_after_official_draw_but_allowed_before(): void
    {
        $this->signIn();
        $event = $this->activeEvent();
        $used = $this->prize($event, 1);
        $unused = $this->prize($event, 1);
        $this->attendees($event, 1);
        $this->draw($event->id, $used, 0)->assertOk();

        $this->delete("/prizes/{$used->id}")->assertSessionHasErrors([
            'form' => 'Hadiah yang sudah memiliki riwayat pengundian resmi tidak dapat dihapus.',
        ]);
        $this->assertModelExists($used);

        $this->delete("/prizes/{$unused->id}")->assertSessionHas('toast.title', 'Hadiah dihapus');
        $this->assertModelMissing($unused);
    }

    public function test_duplicate_appends_a_copy_with_fresh_status(): void
    {
        $this->signIn();
        $event = $this->activeEvent();
        $prize = $this->prize($event, 4, ['tier_name' => 'Hadiah 5', 'status' => 'SELESAI']);

        $this->post("/prizes/{$prize->id}/duplicate")->assertSessionHas('toast.title', 'Hadiah diduplikasi');

        $copy = Prize::where('tier_name', 'Hadiah 5 (Salinan)')->firstOrFail();
        $this->assertSame($prize->product_name, $copy->product_name);
        $this->assertSame(4, $copy->quota);
        $this->assertSame(2, $copy->sort_order);
        $this->assertSame('BELUM_DIMULAI', $copy->status->value);
    }

    public function test_reorder_follows_the_given_id_list(): void
    {
        $this->signIn();
        $event = $this->activeEvent();
        [$a, $b, $c] = [$this->prize($event), $this->prize($event), $this->prize($event)];

        $this->post('/prizes/reorder', ['ids' => [$c->id, $a->id, $b->id]])->assertSessionHasNoErrors();

        $this->assertSame([1, 2, 3], [$c->refresh()->sort_order, $a->refresh()->sort_order, $b->refresh()->sort_order]);
    }

    public function test_image_url_only_accepts_prize_paths(): void
    {
        $this->signIn();
        $this->activeEvent();

        foreach (['/images/prizes/lucky-draw/a.png', '/storage/prizes/x.jpg'] as $ok) {
            $this->post('/prizes', $this->payload(['image_url' => $ok]))->assertSessionHasNoErrors();
        }
        foreach (['https://evil.test/a.png', '//evil.test/a.png', '/etc/passwd', '/images/../secret', 'javascript:alert(1)'] as $bad) {
            $this->post('/prizes', $this->payload(['image_url' => $bad]))->assertSessionHasErrors('image_url');
        }
        $this->assertSame(2, Prize::count());
    }

    public function test_image_upload_is_stored_and_limited_to_1_5_mb(): void
    {
        Storage::fake('public');
        $this->signIn();
        $this->activeEvent();

        $this->post('/prizes', $this->payload(['image' => UploadedFile::fake()->image('p.png')->size(1000)]))->assertSessionHasNoErrors();
        $prize = Prize::firstOrFail();
        $this->assertStringStartsWith('/storage/prizes/', $prize->image_url);
        $this->assertCount(1, Storage::disk('public')->files('prizes'));

        $this->post('/prizes', $this->payload(['image' => UploadedFile::fake()->image('big.png')->size(1600)]))
            ->assertSessionHasErrors(['image' => 'Ukuran gambar maksimal 1,5 MB.']);
        $this->assertSame(1, Prize::count());
    }
}
