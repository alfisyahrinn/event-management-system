<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\DrawMode;
use App\Enums\DrawPhase;
use App\Enums\StageViewMode;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StageState extends Model
{
    /** @var list<string> */
    protected $fillable = [
        'event_id', 'mode', 'view_mode', 'active_prize_id', 'phase', 'active_slot_index', 'revealed_slots',
        'pending_result_id', 'stop_duration_ms', 'countdown_value', 'auto_running', 'paused',
        'blank_screen', 'audio_unlocked', 'sequence', 'last_command_id', 'last_command_label',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'mode' => DrawMode::class,
            'view_mode' => StageViewMode::class,
            'phase' => DrawPhase::class,
            'revealed_slots' => 'array',
            'auto_running' => 'boolean',
            'paused' => 'boolean',
            'blank_screen' => 'boolean',
            'audio_unlocked' => 'boolean',
            'sequence' => 'integer',
        ];
    }

    /** @return BelongsTo<Event, $this> */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }
}
