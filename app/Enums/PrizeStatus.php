<?php

declare(strict_types=1);

namespace App\Enums;

enum PrizeStatus: string
{
    case NotStarted = 'BELUM_DIMULAI';
    case InProgress = 'SEDANG_BERLANGSUNG';
    case AwaitingConfirmation = 'MENUNGGU_KONFIRMASI';
    case Finished = 'SELESAI';
    case Paused = 'DIJEDA';
}
