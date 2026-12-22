<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\DrawMode;
use App\Enums\ParticipantCategory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Participant extends Model
{
    use HasFactory;

    /** @var list<string> */
    protected $fillable = [
        'event_id', 'is_simulation', 'no', 'name', 'badge', 'unit_kerja', 'card_number',
        'category', 'is_active', 'attended_at',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'is_simulation' => 'boolean',
            'category' => ParticipantCategory::class,
            'is_active' => 'boolean',
            'attended_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Event, $this> */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    /** @return HasOne<AttendanceRecord, $this> */
    public function attendance(): HasOne
    {
        return $this->hasOne(AttendanceRecord::class);
    }

    /** Participants of one pool: the official list or the rehearsal (simulation) list. */
    public function scopeInPool(Builder $query, DrawMode $mode): void
    {
        $query->where('is_simulation', $mode === DrawMode::Simulation);
    }

    /** Active and already checked in: the only people who may be drawn. */
    public function scopeEligible(Builder $query): void
    {
        $query->where('is_active', true)->whereNotNull('attended_at');
    }
}
