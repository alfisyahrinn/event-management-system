<?php

declare(strict_types=1);

namespace App\Enums;

enum StageViewMode: string
{
    case Opening = 'OPENING';
    case PrizeShowcase = 'PRIZE_SHOWCASE';
    case CardsReady = 'CARDS_READY';
    case Drawing = 'DRAWING';
    case AllWinners = 'ALL_WINNERS';
    case Sponsor = 'SPONSOR';
    case Intermission = 'INTERMISSION';
    case Closing = 'CLOSING';
    case Blank = 'BLANK';
}
