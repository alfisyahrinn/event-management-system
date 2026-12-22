<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AttendanceRecord extends Model
{
    use HasFactory;

    /** @var list<string> */
    protected $fillable = [
        'event_id', 'participant_id', 'checked_in_at', 'desk_name', 'operator_name',
        'hat_eligible', 'hat_distributed_at',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'checked_in_at' => 'datetime',
            'hat_eligible' => 'boolean',
            'hat_distributed_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Participant, $this> */
    public function participant(): BelongsTo
    {
        return $this->belongsTo(Participant::class);
    }

    /** @return BelongsTo<Event, $this> */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }
}
