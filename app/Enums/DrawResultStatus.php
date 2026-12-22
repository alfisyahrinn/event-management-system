<?php

declare(strict_types=1);

namespace App\Enums;

enum DrawResultStatus: string
{
    case Pending = 'PENDING';
    case Confirmed = 'CONFIRMED';
    case Disqualified = 'DISQUALIFIED';
    case CancelledReturned = 'CANCELLED_RETURNED';
    case Replaced = 'REPLACED';

    /** Statuses that occupy a prize slot. */
    public static function active(): array
    {
        return [self::Pending, self::Confirmed];
    }

    /** Statuses that stop a participant from being drawn again. */
    public static function blocking(): array
    {
        return [self::Pending, self::Confirmed, self::Disqualified];
    }

    /** @return list<string> */
    public static function values(array $cases): array
    {
        return array_map(static fn (self $case): string => $case->value, $cases);
    }
}
