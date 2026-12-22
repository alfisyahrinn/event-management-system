# Rencana migrasi: React + Express  ➜  Laravel 13 + Inertia + React + MySQL

Branch: `feat/laravel-inertia`. Titik awal aplikasi lama: commit `5d4fb30` (aman di `main`).
Acuan perilaku: `FLOWS.md`. Catatan kemajuan: `PROGRESS.md`.

## Keputusan arsitektur
| Hal | Keputusan |
|---|---|
| Runtime | PHP 8.5 (FlyEnv), Laravel 13.x, MySQL 8.0 (`pim_event`, tes: `pim_event_testing`) |
| Frontend | React 19 + TS + Tailwind 4 + three.js dipindah ke `resources/js` (tidak ditulis ulang). Inertia v2. |
| Routing | Jalur URL sama seperti sekarang (`/dashboard`, `/prizes`, ...; bukan hash lagi). Nama route di server. |
| Alur kode | Route → Middleware(auth, can) → FormRequest → Controller (tipis) → Service (transaksi DB) → Model → Response |
| Response | Halaman: `Inertia::render`. Form biasa: redirect + flash `toast`. Aksi live (scan, undi, panggung): JSON (API Resource). |
| Data ke frontend | Prop bersama `pim` (snapshot acara aktif, dibuat `PimSnapshotService` dengan query per tabel + eager loading). Fasad `usePimStore` dipertahankan agar halaman tidak berubah; aksinya memanggil endpoint server. |
| Layar publik | Live Stage & Monitor Absensi: sesi login ATAU token perangkat (`X-Stage-Token`). Snapshot khusus (tanpa nomor kartu). |
| Realtime | Reverb (Echo) sebagai "bel": channel publik hanya membawa `{sequence}`; klien lalu mengambil data lewat endpoint yang terotentikasi. Jika WebSocket mati: polling otomatis. |
| Acak undian | `random_int()` di server, di dalam transaksi + `lockForUpdate`. |
| Keamanan | bcrypt, rate limit login, CSRF, FormRequest, `$fillable`, Policy/Gate dari 12 izin, token perangkat ter-hash, header keamanan (tanpa CSP), cookie HttpOnly+SameSite. |
| N+1 | `Model::preventLazyLoading()` di non-production + tes jumlah query. |
| Kode | Pint (PSR-12), Larastan, `declare(strict_types=1)`, Enum PHP, `final` service/controller bila wajar. |
| Tes | PHPUnit Feature tests per alur + aturan unik DB; perbandingan visual Chrome headless; gladi alur penuh. |

## Struktur backend
```
app/Enums            UserRole, ParticipantCategory, EventStatus, DrawMode, PrizeStatus, DrawResultStatus,
                     PrizeClaimStatus, StageViewMode, DrawPhase, ActivityCategory, DrawStyle, BoxStyle
app/Models           User, Event, Participant, Prize, DrawResult, AttendanceRecord, ActivityLog, StageState, StageToken
app/Services         AuthService, EventService, ParticipantService, ParticipantImportService, PrizeService,
                     AttendanceService, DrawService, StageService, WinnerService, SimulationService,
                     UserService, StageTokenService, BackupService, ActivityLogger, PimSnapshotService
app/Http/Controllers (satu per sumber daya) | Requests | Resources | Middleware (EnsureStageAccess, SecurityHeaders)
app/Events           StageStateChanged, AttendanceRecorded, DataChanged (ShouldBroadcastNow)
database/migrations  satu per tabel; database/seeders (AkunDemo, ContohData); console: pim:import-prizes
```

## Tahapan
1. Scaffold, MySQL, branch  2. Migration/Model/Enum  3. Import hadiah (hanya hadiah, sesuai permintaan)  4. Auth/izin/keamanan
5. Service + Controller + Route + tes  6. Frontend ke Inertia (skeleton, toast)  7. Realtime (Reverb + fallback)
8. Tes penuh + perbandingan tampilan + gladi, perbaiki sampai lolos.
