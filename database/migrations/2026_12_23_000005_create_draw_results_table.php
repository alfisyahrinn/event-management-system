<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('draw_results', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('event_id')->constrained()->cascadeOnDelete();
            $table->foreignId('prize_id')->constrained()->cascadeOnDelete();
            $table->foreignId('participant_id')->constrained()->cascadeOnDelete();
            $table->string('mode', 12);
            $table->unsignedSmallInteger('slot_index');
            $table->unsignedInteger('draw_order');

            // Immutable snapshot: history must not change when master data is edited later.
            $table->string('participant_name');
            $table->string('participant_badge', 32);
            $table->string('participant_unit', 120);
            $table->string('participant_category', 8);
            $table->string('prize_tier_name', 100);
            $table->string('prize_product_name', 150);

            $table->string('status', 20);
            $table->string('claim_status', 16)->default('BELUM_DIAMBIL');
            $table->text('claim_note')->nullable();
            $table->timestamp('claimed_at')->nullable();
            $table->timestamp('drawn_at');
            $table->string('drawn_by');
            $table->timestamp('confirmed_at')->nullable();
            $table->string('confirmed_by')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->string('cancelled_by')->nullable();
            $table->text('cancel_reason')->nullable();
            $table->unsignedBigInteger('replaced_by_result_id')->nullable();
            $table->unsignedBigInteger('replaces_result_id')->nullable();

            // Database-level guards against races between two operators:
            // one active winner per prize slot, and one active/disqualified result per participant.
            $table->string('active_slot_key', 64)->nullable()
                ->virtualAs("IF(status IN ('PENDING','CONFIRMED'), CONCAT(prize_id, ':', mode, ':', slot_index), NULL)")
                ->unique();
            $table->string('active_participant_key', 64)->nullable()
                ->virtualAs("IF(status IN ('PENDING','CONFIRMED','DISQUALIFIED'), CONCAT(event_id, ':', mode, ':', participant_id), NULL)")
                ->unique();

            $table->timestamps();

            $table->index(['event_id', 'mode', 'draw_order']);
            $table->index(['prize_id', 'mode', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('draw_results');
    }
};
