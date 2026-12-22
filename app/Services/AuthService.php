<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\ActivityCategory;
use App\Models\Event;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;

final class AuthService
{
    public function __construct(private readonly ActivityLogger $logger) {}

    /** Logs in with username or e-mail. Inactive accounts and wrong passwords get the same message on purpose. */
    public function login(Request $request, string $login, string $password, bool $remember = false): User
    {
        $field = str_contains($login, '@') ? 'email' : 'username';

        $ok = Auth::attempt([$field => mb_strtolower(trim($login)), 'password' => $password, 'is_active' => true], $remember);

        if (! $ok) {
            throw ValidationException::withMessages(['username' => 'Username atau password salah.']);
        }

        $request->session()->regenerate(); // new session id after login blocks session fixation

        /** @var User $user */
        $user = Auth::user();
        $user->forceFill(['last_login_at' => now()])->save();

        $this->logger->log($this->activeEvent(), ActivityCategory::Auth, 'Login',
            "{$user->name} masuk ke sistem sebagai {$user->role->value}.", actor: $user);

        return $user;
    }

    public function logout(Request $request): void
    {
        $user = $request->user();

        if ($user instanceof User) {
            $this->logger->log($this->activeEvent(), ActivityCategory::Auth, 'Logout',
                "{$user->name} keluar dari sistem.", actor: $user);
        }

        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();
    }

    private function activeEvent(): ?Event
    {
        return Event::query()->where('is_active', true)->first();
    }
}
