<?php

declare(strict_types=1);

namespace App\Enums;

enum UserRole: string
{
    case SuperAdmin = 'SUPER_ADMIN';
    case AdminEvent = 'ADMIN_EVENT';
    case OperatorLuckyDraw = 'OPERATOR_LUCKY_DRAW';
    case OperatorAttendance = 'OPERATOR_ABSENSI';
    case Viewer = 'VIEWER';
    case StageDisplay = 'STAGE_DISPLAY';

    /** @return list<Permission> */
    public function permissions(): array
    {
        return match ($this) {
            self::SuperAdmin => Permission::cases(),
            self::AdminEvent => [
                Permission::ManageEvents, Permission::ManageParticipants, Permission::ManagePrizes,
                Permission::RunDraw, Permission::ConfirmWinner, Permission::ManageSettings,
                Permission::ExportCardNumber, Permission::ViewAudit, Permission::ViewDrawData,
            ],
            self::OperatorLuckyDraw => [Permission::RunDraw, Permission::ConfirmWinner, Permission::ViewDrawData],
            self::OperatorAttendance => [Permission::ManageAttendance],
            self::Viewer => [Permission::ViewAudit, Permission::ViewDrawData],
            self::StageDisplay => [],
        };
    }

    public function can(Permission $permission): bool
    {
        return in_array($permission, $this->permissions(), true);
    }

    /** All permissions as the `{key: bool}` map the frontend expects. */
    public function permissionMap(): array
    {
        $map = [];
        foreach (Permission::cases() as $permission) {
            $map[$permission->value] = $this->can($permission);
        }

        return $map;
    }

    public function label(): string
    {
        return match ($this) {
            self::SuperAdmin => 'Super Admin',
            self::AdminEvent => 'Admin Event',
            self::OperatorLuckyDraw => 'Operator Lucky Draw',
            self::OperatorAttendance => 'Operator Absensi',
            self::Viewer => 'Viewer / Management',
            self::StageDisplay => 'Layar Panggung',
        };
    }
}
