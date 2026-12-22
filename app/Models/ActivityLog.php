<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\ActivityCategory;
use App\Enums\DrawMode;
use App\Enums\UserRole;
use Illuminate\Database\Eloquent\Model;

class ActivityLog extends Model
{
    public const UPDATED_AT = null;

    /** @var list<string> */
    protected $fillable = [
        'event_id', 'user_id', 'actor_name', 'actor_role', 'category', 'action', 'description', 'mode',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'actor_role' => UserRole::class,
            'category' => ActivityCategory::class,
            'mode' => DrawMode::class,
            'created_at' => 'datetime',
        ];
    }
}
