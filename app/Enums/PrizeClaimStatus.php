<?php

declare(strict_types=1);

namespace App\Enums;

enum PrizeClaimStatus: string
{
    case NotClaimed = 'BELUM_DIAMBIL';
    case Claimed = 'SUDAH_DIAMBIL';
    case Represented = 'DIWAKILKAN';
    case Postponed = 'DITUNDA';

    public function setsClaimedAt(): bool
    {
        return $this === self::Claimed || $this === self::Represented;
    }
}
