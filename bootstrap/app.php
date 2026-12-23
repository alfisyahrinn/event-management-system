<?php

use App\Http\Middleware\EnsureDisplayAccess;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\KeepFlash;
use App\Http\Middleware\SecurityHeaders;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        channels: __DIR__.'/../routes/channels.php',
        health: '/up',
        then: function (): void {
            // JSON endpoints used by the live screens (scan, draw, stage commands). Session + CSRF like web.
            Route::middleware(['web', KeepFlash::class])->prefix('live')->name('live.')->group(base_path('routes/live.php'));
        },
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->web(append: [SecurityHeaders::class, HandleInertiaRequests::class]);
        $middleware->alias(['display' => EnsureDisplayAccess::class]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('live/*') || $request->expectsJson(),
        );
    })->create();
