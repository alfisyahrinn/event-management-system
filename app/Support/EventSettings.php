<?php

declare(strict_types=1);

namespace App\Support;

/** Default per-event settings. Mirrors DEFAULT_EVENT_SETTINGS used by the stage screens. */
final class EventSettings
{
    /** @return array<string, mixed> */
    public static function defaults(): array
    {
        return [
            'eligibilityRule' => 'ATTENDED_ONLY',
            'eligibilityLocked' => false,
            'countdownSeconds' => 3,
            'grandCountdownSeconds' => 10,
            'suspenseSeconds' => 2,
            'cardFlipSeconds' => 1.2,
            'celebrationSeconds' => 2.2,
            'autoDelaySeconds' => 4.5,
            'autoModeEnabled' => false,
            'cardsPerPage' => 10,
            'showBadgeOnStage' => true,
            'showUnitOnStage' => true,
            'glowIntensity' => 75,
            'particleIntensity' => 65,
            'confettiIntensity' => 85,
            'fireworksEnabled' => true,
            'cameraZoomEnabled' => true,
            'reducedMotion' => false,
            'performanceMode' => false,
            'tagline' => 'Bersama Tumbuh Berkelanjutan · PT Pupuk Iskandar Muda',
            'audio' => [
                'muted' => false,
                'masterVolume' => 85,
                'musicVolume' => 55,
                'sfxVolume' => 85,
            ],
        ];
    }

    /**
     * Stored settings laid over the defaults, so a key added later is never missing.
     *
     * @param  array<string, mixed>|null  $stored
     * @return array<string, mixed>
     */
    public static function merge(?array $stored): array
    {
        return array_replace_recursive(self::defaults(), $stored ?? []);
    }
}
