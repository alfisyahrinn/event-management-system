<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\ActivityCategory;
use App\Enums\DrawMode;
use App\Enums\UserRole;
use App\Models\ActivityLog;
use App\Models\Event;
use App\Models\User;
use Illuminate\Support\Facades\Auth;

/** Writes the audit trail shown on the "Log Aktivitas" page. */
final class ActivityLogger
{
    public function log(
        ?Event $event,
        ActivityCategory $category,
        string $action,
        string $description,
        ?DrawMode $mode = null,
        ?User $actor = null,
    ): ActivityLog {
        $actor ??= Auth::user();

        return ActivityLog::create([
            'event_id' => $event?->id,
            'user_id' => $actor?->id,
            'actor_name' => $actor?->name ?? 'Sistem',
            'actor_role' => ($actor?->role ?? UserRole::SuperAdmin)->value,
            'category' => $category->value,
            'action' => $action,
            'description' => $description,
            'mode' => $mode?->value,
        ]);
    }
}
