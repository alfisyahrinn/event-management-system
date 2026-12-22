<?php

declare(strict_types=1);

namespace App\Enums;

enum DrawPhase: string
{
    case Idle = 'IDLE';
    case Entrance = 'ENTRANCE';
    case Selection = 'SELECTION';
    case Suspense = 'SUSPENSE';
    case Countdown = 'COUNTDOWN';
    case Reveal = 'REVEAL';
    case Celebration = 'CELEBRATION';
    case RoundCompleted = 'ROUND_COMPLETED';
}
