<?php

declare(strict_types=1);

namespace App\Enums;

enum DrawMode: string
{
    case Official = 'OFFICIAL';
    case Simulation = 'SIMULATION';
}
