<?php

declare(strict_types=1);

namespace App\Providers;

use App\Enums\Permission;
use App\Models\User;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        // The screens read plain arrays/objects, not Laravel's {"data": ...} envelope.
        JsonResource::withoutWrapping();

        // Inertia DevTools writes every request's props to disk; our `pim` prop is large (megabytes) and it ran PHP out of memory.
        config(['inertia.devtools.enabled' => false]);

        // Catch N+1 queries and silently dropped fields while developing and testing; never in production.
        Model::preventLazyLoading(! $this->app->isProduction());
        Model::preventSilentlyDiscardingAttributes(! $this->app->isProduction());

        // One gate per permission, named exactly like the frontend permission keys (`can:runDraw`).
        foreach (Permission::cases() as $permission) {
            Gate::define($permission->value, fn (User $user): bool => $user->is_active && $user->hasPermission($permission));
        }

        RateLimiter::for('login', fn (Request $request): Limit => Limit::perMinute(5)
            ->by(Str::lower((string) $request->input('username')).'|'.$request->ip()));

        // Scans and stage commands are frequent on event day; this only stops runaway loops.
        RateLimiter::for('live', fn (Request $request): Limit => Limit::perMinute(6000)
            ->by($request->user()?->id ?? $request->ip()));
    }
}
