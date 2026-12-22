<?php

declare(strict_types=1);

namespace App\Enums;

enum ActivityCategory: string
{
    case Auth = 'AUTH';
    case Event = 'EVENT';
    case Participant = 'PARTICIPANT';
    case Prize = 'PRIZE';
    case Draw = 'DRAW';
    case Winner = 'WINNER';
    case Attendance = 'ATTENDANCE';
    case Settings = 'SETTINGS';
    case System = 'SYSTEM';
}
