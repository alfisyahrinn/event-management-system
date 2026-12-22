<?php

declare(strict_types=1);

namespace App\Enums;

enum EventStatus: string
{
    case Draft = 'DRAFT';
    case Preparation = 'PERSIAPAN';
    case Ongoing = 'BERLANGSUNG';
    case Paused = 'DIJEDA';
    case Finished = 'SELESAI';
    case Archived = 'DIARSIPKAN';
}
