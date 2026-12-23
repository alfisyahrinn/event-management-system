<?php

use App\Http\Controllers\Auth\LoginController;
use App\Http\Controllers\DisplayController;
use App\Http\Controllers\EventController;
use App\Http\Controllers\ParticipantController;
use App\Http\Controllers\ParticipantImportController;
use App\Http\Controllers\PrizeController;
use App\Http\Controllers\StageTokenController;
use App\Http\Controllers\UserController;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;

Route::get('/', fn () => redirect(Auth::check() ? Auth::user()->homePath() : '/login'));

// ---- Guests -------------------------------------------------------------------------------------------------------
Route::middleware('guest')->group(function (): void {
    Route::get('/login', [LoginController::class, 'create'])->name('login');
    Route::post('/login', [LoginController::class, 'store'])->middleware('throttle:login')->name('login.store');
});

// ---- Big screens: a logged-in user OR a device token for that event -----------------------------------------------
Route::middleware('display')->group(function (): void {
    Route::get('/stage/{event}', [DisplayController::class, 'stage'])->name('stage');
    Route::get('/attendance-display/{event}', [DisplayController::class, 'attendance'])->name('attendance-display');
});

// ---- Signed-in staff ----------------------------------------------------------------------------------------------
Route::middleware('auth')->group(function (): void {
    Route::post('/logout', [LoginController::class, 'destroy'])->name('logout');

    // Pages that only read the shared `pim` data
    Route::inertia('/events', 'Events')->name('events.index');
    Route::inertia('/participants', 'Participants')->name('participants.index');
    Route::inertia('/participants/import', 'ParticipantsImport')->name('participants.import');

    // Everything about the draw (an attendance-only role must not even see who won)
    Route::middleware('can:viewDrawData')->group(function (): void {
        Route::inertia('/dashboard', 'Dashboard')->name('dashboard');
        Route::inertia('/prizes', 'Prizes')->name('prizes.index');
        Route::inertia('/lucky-draw/control', 'ControlCenter')->name('control-center');
        Route::inertia('/lucky-draw/history', 'DrawHistory')->name('draw-history');
        Route::inertia('/lucky-draw/simulation', 'Simulation')->name('simulation');
        Route::inertia('/winners', 'Winners')->name('winners');
        Route::inertia('/reports', 'Reports')->name('reports');
    });
    Route::inertia('/attendance', 'Attendance')->name('attendance');
    Route::redirect('/attedance', '/attendance'); // old misspelt address
    Route::inertia('/merchandise', 'Merchandise')->name('merchandise');
    Route::inertia('/users', 'Users')->middleware('can:manageUsers')->name('users.index');
    Route::inertia('/activity-logs', 'ActivityLogs')->middleware('can:viewAudit')->name('activity-logs.index');

    Route::post('/events/reset-town-hall', [EventController::class, 'resetTownHall'])->middleware('can:resetOfficial')->name('events.reset-town-hall');

    Route::middleware('can:manageEvents')->group(function (): void {
        Route::post('/events', [EventController::class, 'store'])->name('events.store');
        Route::put('/events/{event}', [EventController::class, 'update'])->name('events.update');
        Route::post('/events/{event}/duplicate', [EventController::class, 'duplicate'])->name('events.duplicate');
        Route::post('/events/{event}/activate', [EventController::class, 'activate'])->name('events.activate');
        Route::post('/events/{event}/demo-data', [EventController::class, 'fillDemoData'])->name('events.demo-data');
    });

    Route::middleware('can:manageParticipants')->group(function (): void {
        Route::post('/participants', [ParticipantController::class, 'store'])->name('participants.store');
        Route::post('/participants/bulk', [ParticipantController::class, 'bulk'])->name('participants.bulk');
        Route::post('/participants/eligible-tkno', [ParticipantController::class, 'eligibleTkno'])->name('participants.eligible-tkno');
        Route::post('/participants/delete-all', [ParticipantController::class, 'destroyAll'])->name('participants.destroy-all');
        Route::post('/participants/import', [ParticipantImportController::class, 'store'])->name('participants.import.store');
        Route::put('/participants/{participant}', [ParticipantController::class, 'update'])->name('participants.update');
        Route::patch('/participants/{participant}/toggle', [ParticipantController::class, 'toggle'])->name('participants.toggle');
        Route::delete('/participants/{participant}', [ParticipantController::class, 'destroy'])->name('participants.destroy');
    });

    Route::middleware('can:managePrizes')->group(function (): void {
        Route::post('/prizes', [PrizeController::class, 'store'])->name('prizes.store');
        Route::post('/prizes/reorder', [PrizeController::class, 'reorder'])->name('prizes.reorder');
        Route::put('/prizes/{prize}', [PrizeController::class, 'update'])->name('prizes.update');
        Route::delete('/prizes/{prize}', [PrizeController::class, 'destroy'])->name('prizes.destroy');
        Route::post('/prizes/{prize}/duplicate', [PrizeController::class, 'duplicate'])->name('prizes.duplicate');
    });

    Route::middleware('can:manageUsers')->group(function (): void {
        Route::post('/users', [UserController::class, 'store'])->name('users.store');
        Route::put('/users/{user}', [UserController::class, 'update'])->name('users.update');
        Route::post('/users/{user}/reset-password', [UserController::class, 'resetPassword'])->name('users.reset-password');
        Route::patch('/users/{user}/role', [UserController::class, 'updateRole'])->name('users.role');
        Route::patch('/users/{user}/toggle', [UserController::class, 'toggle'])->name('users.toggle');
        Route::post('/stage-tokens', [StageTokenController::class, 'store'])->name('stage-tokens.store');
        Route::delete('/stage-tokens/{stageToken}', [StageTokenController::class, 'destroy'])->name('stage-tokens.destroy');
    });
});
