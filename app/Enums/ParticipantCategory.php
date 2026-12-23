<?php

declare(strict_types=1);

namespace App\Enums;

enum ParticipantCategory: string
{
    case Tko = 'TKO';
    case Tkno = 'TKNO';
    case Magang = 'MAGANG'; // interns: no hat, otherwise like TKNO
}
