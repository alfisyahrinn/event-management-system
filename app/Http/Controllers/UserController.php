<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Enums\UserRole;
use App\Http\Requests\StoreUserRequest;
use App\Http\Requests\UpdateUserRequest;
use App\Http\Requests\UpdateUserRoleRequest;
use App\Models\User;
use App\Services\EventService;
use App\Services\UserService;
use App\Support\Toast;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

final class UserController extends Controller
{
    public function __construct(
        private readonly UserService $users,
        private readonly EventService $events,
    ) {}

    public function store(StoreUserRequest $request): RedirectResponse
    {
        ['user' => $user, 'password' => $password, 'generated' => $generated] = $this->users->create($request->validated(), $this->events->active());

        return back()->with('toast', Toast::success(
            'Pengguna ditambahkan',
            $generated
                ? "{$user->name} — password sementara: {$password} (catat sekarang, tidak akan ditampilkan lagi)"
                : "{$user->name} — login dengan password yang Anda isi.",
        ));
    }

    public function update(UpdateUserRequest $request, User $user): RedirectResponse
    {
        $this->users->update($user, $request->validated(), $request->user(), $this->events->active());

        return back()->with('toast', Toast::success('Data akun diperbarui'));
    }

    public function resetPassword(User $user): RedirectResponse
    {
        $password = $this->users->resetPassword($user, $this->events->active());

        return back()->with('toast', Toast::success(
            'Password direset',
            "{$user->name} — password baru: {$password} (catat sekarang, tidak akan ditampilkan lagi)",
        ));
    }

    public function updateRole(UpdateUserRoleRequest $request, User $user): RedirectResponse
    {
        $this->users->updateRole($user, UserRole::from($request->validated('role')), $this->events->active());

        return back()->with('toast', Toast::success('Peran pengguna diperbarui'));
    }

    public function toggle(Request $request, User $user): RedirectResponse
    {
        $this->users->toggleActive($user, $request->user());

        return back();
    }
}
