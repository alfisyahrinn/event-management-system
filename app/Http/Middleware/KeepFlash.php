<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Background calls (polling, heartbeat) must not use up the one-time message (toast, new password, device token)
 * that the previous action left for the next page. Without this a poll that lands between the POST and its
 * redirect makes the message vanish.
 */
final class KeepFlash
{
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->hasSession()) {
            $request->session()->reflash();
        }

        return $next($request);
    }
}
