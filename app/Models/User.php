<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\Permission;
use App\Enums\UserRole;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;

class User extends Authenticatable
{
    use HasFactory;

    /** @var list<string> */
    protected $fillable = ['name', 'username', 'email', 'password', 'role', 'unit', 'is_active'];

    /** @var list<string> */
    protected $hidden = ['password', 'remember_token'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'role' => UserRole::class,
            'is_active' => 'boolean',
            'last_login_at' => 'datetime',
            'password' => 'hashed',
        ];
    }

    public function hasPermission(Permission $permission): bool
    {
        return $this->role->can($permission);
    }

    /** First page after login: roles that cannot see the draw (attendance desk) start at the scan desk. */
    public function homePath(): string
    {
        return $this->hasPermission(Permission::ViewDrawData) ? '/dashboard' : '/attendance';
    }
}
