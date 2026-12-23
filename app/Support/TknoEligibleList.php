<?php

declare(strict_types=1);

namespace App\Support;

use App\Enums\ParticipantCategory;
use App\Models\Participant;

/** The TKNO who are on the "Lucky Draw = YA" list (database/data/town_hall_2027_tkno_eligible.json). */
final class TknoEligibleList
{
    /** @return list<string> */
    public static function badges(): array
    {
        return json_decode((string) file_get_contents(database_path('data/town_hall_2027_tkno_eligible.json')), true);
    }

    public static function includes(Participant $participant): bool
    {
        return $participant->category === ParticipantCategory::Tkno && in_array($participant->badge, self::badges(), true);
    }
}
