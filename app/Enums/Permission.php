<?php

declare(strict_types=1);

namespace App\Enums;

/** Capabilities checked by Gates. Values match the frontend `ROLE_PERMISSIONS` keys. */
enum Permission: string
{
    case ManageEvents = 'manageEvents';
    case ManageParticipants = 'manageParticipants';
    case ManagePrizes = 'managePrizes';
    case RunDraw = 'runDraw';
    case ConfirmWinner = 'confirmWinner';
    case CancelConfirmedWinner = 'cancelConfirmedWinner';
    case ManageAttendance = 'manageAttendance';
    case ManageUsers = 'manageUsers';
    case ManageSettings = 'manageSettings';
    case ResetOfficial = 'resetOfficial';
    case ExportCardNumber = 'exportCardNumber';
    case ViewAudit = 'viewAudit';
    case ViewDrawData = 'viewDrawData'; // dashboard, prizes, lucky draw, winners, reports: everything about the draw
}
