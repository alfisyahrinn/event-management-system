<?php

declare(strict_types=1);

namespace App\Enums;

enum AnimationPreset: string
{
    case Classic = 'CLASSIC';
    case Cinematic = 'CINEMATIC';
    case GoldenMoment = 'GOLDEN_MOMENT';
}
