<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Models\Event;
use Inertia\Inertia;
use Inertia\Response;

/** The two public big-screen pages. Access is decided by the `display` middleware. */
final class DisplayController extends Controller
{
    public function stage(Event $event): Response
    {
        return Inertia::render('LiveStage', ['eventId' => (string) $event->id]);
    }

    public function attendance(Event $event): Response
    {
        return Inertia::render('AttendanceDisplay', ['eventId' => (string) $event->id]);
    }
}
