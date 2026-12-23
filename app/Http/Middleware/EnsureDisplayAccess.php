<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Enums\Permission;
use App\Models\Event;
use App\Models\User;
use App\Services\StageTokenService;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Gate for the big-screen pages and their data endpoints. A request gets in when it comes from a logged-in user,
 * or carries a valid device token for this event (header `X-Stage-Token`, or `?token=` on the first page load).
 */
final class EnsureDisplayAccess
{
    public function __construct(private readonly StageTokenService $tokens) {}

    public function handle(Request $request, Closure $next): Response
    {
        $event = $request->route('event');
        abort_unless($event instanceof Event, 404);

        $user = $request->user();
        $allowedUser = $user instanceof User && $user->is_active && (
            $user->hasPermission(Permission::ViewDrawData)
            || $request->routeIs('attendance-display', 'live.sequence', 'live.heartbeat', 'live.last-scan')
        );

        $plain = $request->header('X-Stage-Token') ?? $request->query('token');
        $token = $allowedUser ? null : $this->tokens->resolve(is_string($plain) ? $plain : null, $event);

        abort_unless($allowedUser || $token !== null, 403, 'Layar ini memerlukan login atau token perangkat yang valid.');

        if ($token !== null && ($token->last_seen_at === null || $token->last_seen_at->lt(now()->subMinute()))) {
            $token->forceFill(['last_seen_at' => now()])->save();
        }

        $request->attributes->set('pim.display', true);

        return $next($request);
    }
}
