<?php

declare(strict_types=1);

namespace App\Enums;

enum PrizeIcon: string
{
    case Watch = 'watch';
    case Tablet = 'tablet';
    case Smartphone = 'smartphone';
    case Tv = 'tv';
    case Laptop = 'laptop';
    case Motor = 'motor';
    case Car = 'car';
    case Gift = 'gift';
}
