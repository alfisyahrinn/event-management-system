<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\ActivityCategory;
use App\Models\Event;
use App\Models\StageHeartbeat;
use App\Models\StageToken;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/** Access keys for the big-screen computers (Live Stage, attendance monitor) that have nobody logged in. */
final class StageTokenService
{
    public const HEARTBEAT_TTL_SECONDS = 15;

    public function __construct(private readonly ActivityLogger $logger) {}

    /** @return array{token: StageToken, plain: string} the plain token is shown once and never stored */
    public function create(Event $event, string $label, int $daysValid = 7): array
    {
        $plain = Str::random(40);

        $token = DB::transaction(function () use ($event, $label, $daysValid, $plain): StageToken {
            $token = StageToken::create([
                'event_id' => $event->id,
                'label' => trim($label) !== '' ? trim($label) : 'Layar Panggung Baru',
                'token_hash' => StageToken::hash($plain),
                'pairing_code' => Str::upper(Str::random(6)),
                'expires_at' => now()->addDays($daysValid),
            ]);

            $this->logger->log($event, ActivityCategory::Settings, 'Buat Token Layar Panggung', "Token baru untuk \"{$token->label}\".");

            return $token;
        });

        return ['token' => $token, 'plain' => $plain];
    }

    public function revoke(StageToken $token): StageToken
    {
        $token->update(['revoked_at' => now()]);
        $this->logger->log($token->event()->first(), ActivityCategory::Settings, 'Cabut Token Layar Panggung',
            "Token layar ({$token->id}) dicabut.");

        return $token;
    }

    /** The token that opens this event's screens, if it is valid. */
    public function resolve(?string $plain, Event $event): ?StageToken
    {
        if ($plain === null || $plain === '') {
            return null;
        }

        return StageToken::query()
            ->usable()
            ->where('event_id', $event->id)
            ->where('token_hash', StageToken::hash($plain))
            ->first();
    }

    /** A screen says "I am alive". Old rows are removed so the "N screens connected" count stays honest. */
    public function heartbeat(Event $event, string $tabId, string $label): void
    {
        StageHeartbeat::query()->upsert(
            [['event_id' => $event->id, 'tab_id' => $tabId, 'label' => $label, 'last_seen_at' => now()]],
            ['tab_id'],
            ['event_id', 'label', 'last_seen_at'],
        );

        StageHeartbeat::query()->where('last_seen_at', '<', now()->subSeconds(self::HEARTBEAT_TTL_SECONDS * 4))->delete();
    }

    /** @return Collection<int, StageHeartbeat> */
    public function connected(Event $event)
    {
        return StageHeartbeat::query()
            ->where('event_id', $event->id)
            ->where('last_seen_at', '>=', now()->subSeconds(self::HEARTBEAT_TTL_SECONDS))
            ->get();
    }
}
