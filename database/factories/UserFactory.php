<?php

namespace Database\Factories;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<User> */
class UserFactory extends Factory
{
    public function definition(): array
    {
        return [
            'name' => fake()->name(),
            'username' => fake()->unique()->userName(),
            'email' => fake()->unique()->safeEmail(),
            'password' => 'password',
            'role' => UserRole::SuperAdmin->value,
            'unit' => 'Panitia',
            'is_active' => true,
        ];
    }

    public function role(UserRole $role): static
    {
        return $this->state(['role' => $role->value]);
    }
}
