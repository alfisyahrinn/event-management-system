<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\ActivityCategory;
use App\Enums\UserRole;
use App\Exceptions\BusinessRuleException;
use App\Models\Event;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

final class UserService
{
    public function __construct(private readonly ActivityLogger $logger) {}

    /**
     * Creates an account. Uses the password the admin typed, or a random temporary one (returned once) when left empty.
     *
     * @param  array{name: string, username: string, email: string, role: string, unit?: ?string, password?: ?string}  $data
     * @return array{user: User, password: ?string, generated: bool}
     */
    public function create(array $data, ?Event $event): array
    {
        $typed = $data['password'] ?? null;
        $password = $typed ?: Str::password(12, symbols: false);

        $user = DB::transaction(function () use ($data, $password, $event): User {
            $user = User::create([
                'name' => trim($data['name']),
                'username' => Str::lower(trim($data['username'])),
                'email' => Str::lower(trim($data['email'])),
                'role' => $data['role'],
                'unit' => trim((string) ($data['unit'] ?? '')),
                'is_active' => true,
                'password' => $password,
            ]);

            $this->logger->log($event, ActivityCategory::Settings, 'Tambah Pengguna',
                "Menambahkan akun {$user->name} ({$user->role->value}).");

            return $user;
        });

        return ['user' => $user, 'password' => $password, 'generated' => ! $typed];
    }

    public function updateRole(User $user, UserRole $role, ?Event $event): User
    {
        $user->update(['role' => $role->value]);
        $this->logger->log($event, ActivityCategory::Settings, 'Ubah Peran Pengguna', "Mengubah peran pengguna menjadi {$role->value}.");

        return $user;
    }

    /** @param  array{name: string, username: string, email: string, role: string, unit?: ?string}  $data */
    public function update(User $user, array $data, User $actor, ?Event $event): User
    {
        if ($user->is($actor) && $data['role'] !== $user->role->value) {
            throw BusinessRuleException::because('Anda tidak dapat mengubah peran akun Anda sendiri.');
        }

        $user->update([
            'name' => trim($data['name']),
            'username' => Str::lower(trim($data['username'])),
            'email' => Str::lower(trim($data['email'])),
            'role' => $data['role'],
            'unit' => trim((string) ($data['unit'] ?? '')),
        ]);
        $this->logger->log($event, ActivityCategory::Settings, 'Ubah Akun Pengguna', "Mengubah data akun {$user->name} ({$user->role->value}).");

        return $user;
    }

    /** Sets a new random password, returned once. The old password stops working at once. */
    public function resetPassword(User $user, ?Event $event): string
    {
        $password = Str::password(12, symbols: false);
        $user->forceFill(['password' => $password, 'remember_token' => Str::random(60)])->save();
        $this->logger->log($event, ActivityCategory::Settings, 'Reset Password', "Mereset password akun {$user->name}.");

        return $password;
    }

    public function toggleActive(User $user, User $actor): User
    {
        if ($user->is($actor)) {
            throw BusinessRuleException::because('Anda tidak dapat menonaktifkan akun Anda sendiri.');
        }

        $user->update(['is_active' => ! $user->is_active]);

        return $user;
    }
}
