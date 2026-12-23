<?php

declare(strict_types=1);

namespace App\Support;

/** WebSocket settings the browser needs (public values only, never a secret). Null = no WebSocket, screens poll. */
final class Realtime
{
    /** @return array<string, mixed>|null */
    public static function clientConfig(): ?array
    {
        $driver = config('broadcasting.default');
        $connection = config("broadcasting.connections.{$driver}", []);
        $key = $connection['key'] ?? null;

        if ($driver === 'pusher') {
            $cluster = $connection['options']['cluster'] ?? null;

            return $key && $cluster ? ['driver' => 'pusher', 'key' => $key, 'cluster' => $cluster] : null;
        }

        if ($driver === 'reverb') {
            $host = $connection['options']['host'] ?? null;

            return $key && $host ? [
                'driver' => 'reverb',
                'key' => $key,
                'host' => $host,
                'port' => (int) ($connection['options']['port'] ?? 443),
                'scheme' => $connection['options']['scheme'] ?? 'https',
            ] : null;
        }

        return null;
    }
}
