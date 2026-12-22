# Progres migrasi

Selesai. Cabang `feat/laravel-inertia`. Titik awal aplikasi lama: commit `5d4fb30` (tetap aman di `main`).

- [x] Branch, MySQL FlyEnv 8.0 (`pim_event`, tes `pim_event_testing`), Laravel 13.48 di PHP 8.5.12
- [x] Frontend dipindah ke `resources/js` tanpa menulis ulang komponen/tampilan
- [x] Skema MySQL dengan aturan unik di level database (satu acara aktif, satu pemenang per slot, satu kemenangan per
      orang, satu absensi per peserta, badge/kartu unik)
- [x] Hadiah diimpor dari data lama (12 hadiah, kuota dan foto dipertahankan); peserta/pemenang lama tidak diimpor (dummy)
- [x] Auth (password, rate limit), izin per peran di server, header keamanan, token perangkat untuk layar publik
- [x] Service + controller + FormRequest + Resource + route untuk semua alur di `FLOWS.md`
- [x] Frontend lewat Inertia: store fasad, toast sukses/gagal, skeleton saat pindah halaman
- [x] Realtime Reverb (bel) + sinkron ringan + polling cadangan
- [x] 74 tes PHP (undian, absensi, izin, token layar, N+1, dst.), TypeScript bersih, Pint bersih
- [x] Uji browser (Chrome): 14 halaman, absensi, peserta, hadiah, pengguna + token, undian Reel dengan layar token,
      undian Box 3D

## Tidak ikut / catatan
- Backup & restore JSON (tidak ada tombolnya di UI lama sejak halaman Pengaturan dihapus): gunakan `mysqldump`.
- Analisis statis Larastan tidak dipasang (unduhan paket gagal di jaringan saat migrasi); Pint + tes + tsc dipakai.
- Status hadiah setelah undian tetap `MENUNGGU_KONFIRMASI` seperti aplikasi lama (hasil undian sendiri langsung `CONFIRMED`).
