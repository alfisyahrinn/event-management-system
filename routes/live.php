<?php

use App\Http\Controllers\Live\AttendanceRecordController;
use App\Http\Controllers\Live\AttendanceScanController;
use App\Http\Controllers\Live\AudioController;
use App\Http\Controllers\Live\DrawController;
use App\Http\Controllers\Live\HatController;
use App\Http\Controllers\Live\SimulationController;
use App\Http\Controllers\Live\StageController;
use App\Http\Controllers\Live\WinnerController;
use Illuminate\Support\Facades\Route;

// JSON actions used while the event is running. Registered under the `web` group (session + CSRF), prefix /live.

Route::middleware(['auth', 'throttle:live'])->group(function (): void {
    Route::post('events/{event}/attendance/scan', AttendanceScanController::class)->middleware('can:manageAttendance')->name('scan');
    Route::post('participants/{participant}/hat', HatController::class)->middleware('can:manageAttendance')->name('hat');
    Route::delete('attendance/{record}', [AttendanceRecordController::class, 'destroy'])->middleware('can:manageAttendance')->name('attendance.destroy');

    Route::middleware('can:runDraw')->group(function (): void {
        Route::post('events/{event}/draws', [DrawController::class, 'store'])->name('draw');
        Route::post('events/{event}/audio', AudioController::class)->name('audio');
        Route::post('events/{event}/stage', [StageController::class, 'patch'])->name('stage.patch');
        Route::post('events/{event}/stage/prize', [StageController::class, 'selectPrize'])->name('stage.prize');
        Route::post('events/{event}/stage/view-mode', [StageController::class, 'setViewMode'])->name('stage.view-mode');
        Route::post('events/{event}/stage/mode', [StageController::class, 'setMode'])->name('stage.mode');
        Route::post('events/{event}/stage/reveal', [StageController::class, 'reveal'])->name('stage.reveal');
        Route::post('events/{event}/simulation/generate', [SimulationController::class, 'generate'])->name('simulation.generate');
        Route::post('events/{event}/simulation/reset', [SimulationController::class, 'reset'])->name('simulation.reset');
    });

    Route::post('events/{event}/draws/reset', [DrawController::class, 'reset'])->middleware('can:resetOfficial')->name('draw.reset');

    Route::middleware('can:confirmWinner')->group(function (): void {
        Route::post('draw-results/{result}/confirm', [WinnerController::class, 'confirm'])->name('winner.confirm');
        Route::post('draw-results/{result}/disqualify', [WinnerController::class, 'disqualify'])->name('winner.disqualify');
        Route::patch('draw-results/{result}/claim', [WinnerController::class, 'claim'])->name('winner.claim');
    });
    Route::post('draw-results/{result}/cancel', [WinnerController::class, 'cancel'])->middleware('can:cancelConfirmedWinner')->name('winner.cancel');
});

// Big screens: session OR device token (see EnsureDisplayAccess)
Route::middleware(['display', 'throttle:live'])->group(function (): void {
    Route::post('events/{event}/heartbeat', [StageController::class, 'heartbeat'])->name('heartbeat');
    Route::get('events/{event}/sequence', [StageController::class, 'sequence'])->name('sequence');
    Route::get('events/{event}/stage-state', [StageController::class, 'state'])->name('stage-state');
    Route::get('events/{event}/last-scan', [StageController::class, 'lastScan'])->name('last-scan');
});
