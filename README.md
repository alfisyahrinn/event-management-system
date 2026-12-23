# PIM Event Management System

Sistem manajemen acara PT Pupuk Iskandar Muda: peserta, absensi RFID, hadiah, dan Lucky Draw panggung
(animasi Tiket Reel atau Box 3D). Dibangun dengan **Laravel 13 + Inertia + React + MySQL**.

## Isi repo

| Bagian | Lokasi |
|---|---|
| Backend (route, controller tipis, service, model, enum) | `app/`, `routes/`, `database/` |
| Tampilan React (halaman, komponen, animasi 3D, suara) | `resources/js/` |
| Dokumen migrasi (alur lama, rencana, catatan) | `docs/migration/` |
| Foto hadiah bawaan | `public/images/prizes/` |
| Suara rekaman opsional untuk Box 3D | `public/sounds/box/` (lihat `README.txt` di sana) |

## Menjalankan di komputer lokal

Syarat: PHP 8.3+ (diuji di 8.5), Composer, Node.js, MySQL 8.

```bash
composer install
npm install
cp .env.example .env            # lalu isi DB_* dan REVERB_APP_KEY / REVERB_APP_SECRET
php artisan key:generate
php artisan migrate --seed      # tabel + akun superadmin + acara Town Hall 2027 (12 hadiah, 1.736 peserta)
php artisan storage:link        # agar foto hadiah yang di-upload bisa dibuka
npm run build                   # atau: npm run dev (saat mengembangkan)

php artisan serve               # http://127.0.0.1:8000
php artisan reverb:start        # realtime (opsional, layar tetap jalan lewat polling tanpa ini)
```

Di Windows cukup klik dua kali `jalankan-aplikasi.bat`.

Login lokal: `superadmin` / `pim2026` (hanya di `APP_ENV=local`; di server isi `PIM_SEED_PASSWORD`
sebelum `db:seed`, atau seeder membuat password acak dan menampilkannya sekali).

## Layar panggung & monitor absensi

* Komputer yang sudah login membuka `/stage/{id acara}` dan `/attendance-display/{id acara}`.
* Komputer layar yang **tidak login** memakai **token perangkat**: menu **Pengguna → Buat Token** menampilkan tautan
  `.../stage/1?token=...` satu kali (hanya hash-nya yang disimpan). `buka-live-stage.bat` membukanya layar penuh di Chrome.

## Tes dan kualitas kode

```bash
php artisan test                # 74 tes: undian, absensi, izin, token layar, N+1, dst.
vendor/bin/pint --test          # gaya kode (PSR-12 / Laravel)
npm run lint                    # TypeScript
```

## Aturan penting di database

Dijaga langsung oleh MySQL (bukan hanya oleh kode), jadi aman walau dua operator bekerja bersamaan:
satu acara aktif, satu pemenang per slot, satu kemenangan per orang per acara, satu absensi per peserta,
badge dan nomor kartu unik per acara.

## Memasang di server (hosting)

1. Isi `.env`: `APP_ENV=production`, `APP_DEBUG=false`, `APP_URL=https://...`, `SESSION_SECURE_COOKIE=true`,
   kredensial MySQL **khusus aplikasi** (bukan `root`), `PIM_SEED_PASSWORD`, dan kunci Reverb sendiri.
2. `composer install --no-dev --optimize-autoloader`, `npm ci && npm run build`, `php artisan migrate --force`,
   `php artisan db:seed --force`, `php artisan storage:link`, lalu `php artisan config:cache route:cache view:cache`.
3. Arahkan document root web server ke folder `public/`.
4. Realtime (pilih satu di `.env`):
   * `BROADCAST_CONNECTION=null` — tanpa WebSocket; layar memakai polling (0,5 detik), tetap berfungsi.
   * `BROADCAST_CONNECTION=pusher` — layanan hosted, cocok untuk hosting bersama (cPanel). Isi `PUSHER_APP_ID`,
     `PUSHER_APP_KEY`, `PUSHER_APP_SECRET`, `PUSHER_APP_CLUSTER` (mis. `ap1`). Hanya sinyal "ada perubahan" yang lewat
     Pusher, tanpa data peserta. Jika tidak bisa terhubung, layar otomatis kembali ke polling.
   * `BROADCAST_CONNECTION=reverb` — server WebSocket sendiri di VPS: jalankan `php artisan reverb:start` di bawah
     supervisor/NSSM, teruskan WebSocket lewat reverse proxy (HTTPS → `wss`), dan isi `allowed_origins` di `config/reverb.php`.
5. Backup: `mysqldump` terjadwal. Tidak ada lagi file JSON data.

## Keamanan

Login dengan password ter-hash dan batas percobaan, CSRF, validasi di server untuk semua input, hak akses per peran
dicek di server (bukan hanya menu), undian diacak di server (`random_int`), layar publik hanya lewat token perangkat dan
tanpa nomor kartu RFID, header keamanan standar, cookie `HttpOnly` + `SameSite`. Content-Security-Policy sengaja tidak
dipasang (memblokir adegan 3D dan suara).
