<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\EventStatus;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Event extends Model
{
    use HasFactory;

    /** @var list<string> */
    protected $fillable = [
        'name', 'subtitle', 'lucky_draw_title', 'description', 'date', 'start_time', 'end_time',
        'location', 'year', 'status', 'is_active', 'config_locked', 'settings',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'date' => 'date:Y-m-d',
            'status' => EventStatus::class,
            'is_active' => 'boolean',
            'config_locked' => 'boolean',
            'settings' => 'array',
        ];
    }

    /** @return HasMany<Participant, $this> */
    public function participants(): HasMany
    {
        return $this->hasMany(Participant::class);
    }

    /** @return HasMany<Prize, $this> */
    public function prizes(): HasMany
    {
        return $this->hasMany(Prize::class)->orderBy('sort_order');
    }

    /** @return HasMany<DrawResult, $this> */
    public function drawResults(): HasMany
    {
        return $this->hasMany(DrawResult::class);
    }

    /** @return HasMany<AttendanceRecord, $this> */
    public function attendanceRecords(): HasMany
    {
        return $this->hasMany(AttendanceRecord::class);
    }

    /** @return HasMany<StageToken, $this> */
    public function stageTokens(): HasMany
    {
        return $this->hasMany(StageToken::class);
    }

    /** @return HasOne<StageState, $this> */
    public function stageState(): HasOne
    {
        return $this->hasOne(StageState::class);
    }
}
