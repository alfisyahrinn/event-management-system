<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Models\Event;
use App\Models\User;
use App\Services\PimSnapshotService;
use Illuminate\Http\Request;
use Inertia\Middleware;

final class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function __construct(private readonly PimSnapshotService $snapshots) {}

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Props every page receives. They are closures, so they are only computed when the page really needs them
     * (a partial reload that asks only for `pim` does not rebuild the rest).
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        // A background refresh (partial reload that does not ask for the toast) must not use up the one-time message.
        $partial = (string) $request->header('X-Inertia-Partial-Data');
        if ($partial !== '' && ! str_contains($partial, 'flash') && $request->hasSession()) {
            $request->session()->reflash();
        }

        return [
            ...parent::share($request),
            'appName' => config('app.name'),
            'flash' => fn (): array => [
                'toast' => $request->session()->get('toast'),
                'stageToken' => $request->session()->get('stageToken'), // plain device token, shown once
            ],
            'pim' => fn (): ?array => $this->snapshot($request),
            // Recorded sound files dropped into public/sounds/box (optional); the screens use them instead of synthesized sounds.
            'boxSounds' => fn (): array => array_map(
                fn (string $file): string => pathinfo($file, PATHINFO_FILENAME),
                glob(public_path('sounds/box/*.mp3')) ?: [],
            ),
            // Local convenience only: pre-fills the login form. Never sent in production.
            'demoLogin' => fn (): ?array => app()->isLocal() ? ['username' => 'superadmin', 'password' => config('pim.demo_password')] : null,
        ];
    }

    /** @return array<string, mixed>|null */
    private function snapshot(Request $request): ?array
    {
        $routeEvent = $request->route('event');
        $user = $request->user();

        // Big-screen routes carry the event and may have no login (they use a device token instead).
        if ($routeEvent instanceof Event && $request->attributes->get('pim.display') === true) {
            return $this->snapshots->forDisplay($request, $routeEvent, withDraw: ! $request->routeIs('attendance-display'));
        }

        if (! $user instanceof User) {
            return null;
        }

        $event = $routeEvent instanceof Event
            ? $routeEvent
            : (Event::query()->where('is_active', true)->first() ?? Event::query()->orderBy('id')->first());

        if ($event === null) {
            return null;
        }

        return $this->snapshots->forAdmin(
            $request,
            $user,
            $event,
            withLogs: $request->routeIs('activity-logs.index'),
            withAccounts: $request->routeIs('users.index'),
        );
    }
}
