<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\DrawMode;
use App\Enums\DrawResultStatus;
use App\Enums\ParticipantCategory;
use App\Enums\PrizeClaimStatus;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DrawResult extends Model
{
    use HasFactory;

    /** @var list<string> */
    protected $fillable = [
        'event_id', 'prize_id', 'participant_id', 'mode', 'slot_index', 'draw_order',
        'participant_name', 'participant_badge', 'participant_unit', 'participant_category',
        'prize_tier_name', 'prize_product_name', 'status', 'claim_status', 'claim_note', 'claimed_at',
        'drawn_at', 'drawn_by', 'confirmed_at', 'confirmed_by', 'cancelled_at', 'cancelled_by',
        'cancel_reason', 'replaced_by_result_id', 'replaces_result_id',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'mode' => DrawMode::class,
            'slot_index' => 'integer',
            'draw_order' => 'integer',
            'participant_category' => ParticipantCategory::class,
            'status' => DrawResultStatus::class,
            'claim_status' => PrizeClaimStatus::class,
            'claimed_at' => 'datetime',
            'drawn_at' => 'datetime',
            'confirmed_at' => 'datetime',
            'cancelled_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Event, $this> */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    /** @return BelongsTo<Prize, $this> */
    public function prize(): BelongsTo
    {
        return $this->belongsTo(Prize::class);
    }

    /** @return BelongsTo<Participant, $this> */
    public function participant(): BelongsTo
    {
        return $this->belongsTo(Participant::class);
    }

    public function scopeForMode(Builder $query, DrawMode $mode): void
    {
        $query->where('mode', $mode->value);
    }

    /** Results that currently hold a prize slot (pending or confirmed). */
    public function scopeHoldingSlot(Builder $query): void
    {
        $query->whereIn('status', DrawResultStatus::values(DrawResultStatus::active()));
    }
}
