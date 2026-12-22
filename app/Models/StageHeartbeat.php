<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class StageHeartbeat extends Model
{
    public $timestamps = false;

    /** @var list<string> */
    protected $fillable = ['event_id', 'tab_id', 'label', 'last_seen_at'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['last_seen_at' => 'datetime'];
    }
}
