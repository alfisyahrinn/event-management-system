<?php

namespace Database\Seeders;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class AccountSeeder extends Seeder
{
    /** Creates the first Super Admin. Outside local/testing the password comes from PIM_SEED_PASSWORD or is random. */
    public function run(): void
    {
        if (User::query()->where('username', 'superadmin')->exists()) {
            return;
        }

        $local = app()->environment('local', 'testing');
        $password = config('pim.seed_password') ?: ($local ? config('pim.demo_password') : Str::password(16, symbols: false));

        User::create([
            'name' => 'Super Admin PIM',
            'username' => 'superadmin',
            'email' => 'superadmin@pim.co.id',
            'password' => $password,
            'role' => UserRole::SuperAdmin->value,
            'unit' => 'Panitia Acara PT PIM',
            'is_active' => true,
        ]);

        if (! $local && ! config('pim.seed_password')) {
            $this->command?->warn("Password superadmin (catat sekarang, tidak ditampilkan lagi): {$password}");
        }
    }
}
