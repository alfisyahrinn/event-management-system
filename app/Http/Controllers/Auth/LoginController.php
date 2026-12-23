<?php

declare(strict_types=1);

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Models\Event;
use App\Services\AuthService;
use App\Support\Toast;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

final class LoginController extends Controller
{
    public function __construct(private readonly AuthService $auth) {}

    public function create(): Response
    {
        $event = Event::query()->where('is_active', true)->first(['name', 'year']);

        // Only the public event title is shown next to the form.
        return Inertia::render('Login', ['event' => $event ? ['name' => $event->name, 'year' => $event->year] : null]);
    }

    public function store(LoginRequest $request): RedirectResponse
    {
        $user = $this->auth->login($request, $request->string('username')->toString(), $request->string('password')->toString(), $request->boolean('remember'));

        return redirect()->intended($user->homePath())
            ->with('toast', Toast::success('Selamat datang, '.$user->role->label()));
    }

    public function destroy(Request $request): RedirectResponse
    {
        $this->auth->logout($request);

        return redirect('/login');
    }
}
