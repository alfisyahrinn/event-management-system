# Alur & aturan bisnis aplikasi LAMA (acuan tes "hasilnya harus sama")

Sumber: `usePimStore.tsx` dan halaman di `resources/js/pages` pada commit `5d4fb30` (branch `main` + Box 3D).
Setiap baris di bawah harus punya padanan di aplikasi Laravel dan lolos tes.

## Peran & izin (`ROLE_PERMISSIONS`)
Peran: SUPER_ADMIN, ADMIN_EVENT, OPERATOR_LUCKY_DRAW, VIEWER (dan peran lain di `types/index.ts`).
Izin: manageEvents, manageParticipants, managePrizes, runDraw, confirmWinner, cancelConfirmedWinner,
manageAttendance, manageUsers, manageSettings, resetOfficial, exportCardNumber, viewAudit.
Nilai izin per peran = tabel `ROLE_PERMISSIONS` di `resources/js/types/index.ts` (dipindah apa adanya ke `App\Enums\UserRole::permissions()`).

## 1. Login / logout
- Lama: cukup username/email aktif, tanpa password. Baru: password wajib (bcrypt), batas 5 percobaan/menit.
- Login/logout dicatat di log aktivitas (kategori AUTH). `lastLoginAt` diperbarui.

## 2. Dashboard
- Donut kehadiran (hadir vs belum), donut kategori (TKO/TKNO), donut kuota hadiah (terkonfirmasi/pending/sisa),
  batang kehadiran per unit kerja, progres undian per kategori hadiah.
- Pemenang yang sedang berputar (`pendingWinnerResultId`) TIDAK ikut dihitung (agar tidak bocor sebelum reveal).

## 3. Acara
- Tambah, edit, duplikat (salin pengaturan + hadiah, status DRAFT, nama "(Salinan)"), jadikan aktif (hanya satu aktif, dijaga database;
  stage state direset ke hadiah pertama), kunci/buka kunci (configLocked), arsipkan (tidak untuk acara aktif),
  isi data dummy (120 peserta, 70% sudah hadir + catatan absensinya, dan 5 door prize bila acara belum punya hadiah).
- Acara baru mendapat hadiah standar (`createDefaultPrizes`) dan `DEFAULT_EVENT_SETTINGS`.

## 4. Peserta
- Tambah: nama, badge, unit wajib; badge unik per acara; nomor kartu (jika diisi) unik per acara. `no` = jumlah peserta + 1.
- Edit: aturan unik yang sama (selain dirinya). Aktif/nonaktif, aksi massal aktif/nonaktif.
- Hapus: DITOLAK jika peserta sudah punya hasil undian resmi ("gunakan Nonaktifkan").
- Pencarian/filter (nama, badge, unit, kategori, kehadiran, status), status "pemenang" ditampilkan per peserta.
- Badge & nomor kartu disimpan sebagai TEKS (angka 0 di depan harus tetap).

## 5. Import Excel peserta
- Parse di browser (xlsx). Strategi SKIP (badge sudah ada dilewati) atau UPDATE (timpa nama/unit/kartu/kategori).
- Hasil: `{inserted, updated, skipped}` + log "Import Excel Peserta". Peserta baru: aktif, belum hadir.

## 6. Hadiah
- Tambah/edit/duplikat ("(Salinan)")/hapus/urutkan. `order` = jumlah hadiah + 1.
- Edit kuota DITOLAK jika < jumlah pemenang aktif (PENDING+CONFIRMED).
- Hapus DITOLAK jika sudah punya riwayat undian resmi.
- Field: tierName, productName, description, quota, imageUrl, listImageUrl, svgKey, cardTheme, animationPreset,
  drawStyle (REEL|BOX_3D), boxStyle (BLUE|RED_GOLD|BLACK_GOLD|KRAFT), isGrandPrize, active, status.
- Foto bawaan (12) di `public/prizes/{lucky-draw,daftar-hadiah}`; upload gambar maks 1,5 MB.

## 7. Absensi RFID (`scanRfidCard`)
- Cari peserta acara aktif berdasarkan nomor kartu (setelah trim).
  - Tidak ketemu -> NOT_FOUND "Kartu {x} tidak terdaftar pada acara aktif."
  - Sudah hadir -> DUPLICATE "SUDAH MELAKUKAN ABSENSI" (tidak mencatat lagi)
  - Baru -> catat kehadiran (desk, operator), `hatEligible = TKO`; hasil SUCCESS_TKO "BERHAK MENDAPATKAN TOPI"
    atau SUCCESS_TKNO "TIDAK MENDAPATKAN TOPI". Log "Scan RFID Hadir".
- Suara per hasil (TKO/TKNO/duplikat/error) di browser. Konfirmasi penyerahan topi hanya untuk TKO yang belum menerima.
- Monitor depan (`/attendance-display/{event}`): menyapa peserta yang baru absen, 5 terakhir, jumlah hadir.

## 8. Undian (`drawSlotWinner`) — aturan inti
- Kunci proses (satu undian pada satu waktu). Mode OFFICIAL atau SIMULATION (pool terpisah).
- Slot sudah punya pemenang aktif (PENDING/CONFIRMED) -> "Slot kartu #N sudah memiliki pemenang aktif."
- Aktif >= kuota -> "Kuota hadiah telah terpenuhi."
- Kandidat = peserta AKTIF + SUDAH HADIR + belum punya hasil berstatus PENDING/CONFIRMED/DISQUALIFIED di acara itu
  (CANCELLED_RETURNED boleh diundi lagi). Satu peserta hanya boleh menang SEKALI per acara per mode.
- Tidak ada kandidat -> "Tidak ada peserta yang memenuhi syarat untuk diundi."
- Pengacakan CSPRNG; hasil langsung berstatus CONFIRMED ("Terverifikasi Absensi RFID"), claimStatus BELUM_DIAMBIL.
- `drawOrder` = jumlah hasil acara di pool itu + 1; `replacesResultId` = hasil DISQUALIFIED/CANCELLED_RETURNED pada slot yang sama.
- Mode OFFICIAL: `eligibilityLocked = true`, status hadiah = MENUNGGU_KONFIRMASI. Stage `pendingWinnerResultId = hasil`.
- Log "Pengundian Resmi"/"Undian Simulasi": "{tier} ({produk}) Slot #N: terpilih {nama} ({badge}) dari {n} peserta eligible."

## 9. Panggung (stage state)
- Satu baris per acara: mode, viewMode (BLANK/OPENING/PRIZE_SHOWCASE/CARDS_READY/DRAWING/ALL_WINNERS/CLOSING...),
  activePrizeId, phase (IDLE/ENTRANCE/SELECTION/SUSPENSE/COUNTDOWN/REVEAL), activeSlotIndex, revealedSlotIndices,
  pendingWinnerResultId, stopDurationMs, autoRunning, paused, blankScreen, sequence, lastCommandLabel.
- `selectActivePrize`: viewMode CARDS_READY, phase IDLE, revealed = slot pemenang aktif hadiah itu.
- `setStageViewMode`: BLANK -> blankScreen; CARDS_READY -> phase ENTRANCE.
- `revealSlotOnStage(slot)`: tambah ke revealed, phase REVEAL, activeSlot=slot, pending=null.
- Control Center (timer di browser): SELECTION -> (420ms) SUSPENSE -> (+suspense) REVEAL, lalu "settle" setelah animasi
  (Reel ±2,8 dtk, Box 3D 18 dtk). Mode otomatis: lanjut slot berikutnya setelah kartu tampil (Reel 3 dtk, Box 7 dtk).

## 10. Pemenang
- Konfirmasi (hadiah: SELESAI jika terkonfirmasi >= kuota; MENUNGGU_KONFIRMASI jika aktif >= kuota; selain itu SEDANG_BERLANGSUNG).
- Gugurkan (DISQUALIFIED + alasan; slot bebas & peserta TIDAK boleh diundi lagi).
- Batalkan & kembalikan ke pool (CANCELLED_RETURNED + alasan; peserta boleh diundi lagi).
- Status pengambilan hadiah: BELUM_DIAMBIL / SUDAH_DIAMBIL / DIWAKILKAN (+ catatan, `claimedAt`).
- Ekspor PDF per kategori, ekspor Excel di halaman Laporan/Pemenang.

## 11. Simulasi & Riwayat
- Mode simulasi memakai pool peserta fiktif (badge 901xxx, kartu 00099xxxxx) dan hasil terpisah; data resmi tidak tersentuh.
- Generate 50–1000 peserta fiktif (menimpa pool & hasil simulasi), reset simulasi, ganti mode (stage ikut berganti).
- Riwayat undian: filter mode (ALL/OFFICIAL/SIMULATION), pencarian.

## 12. Pengguna & token layar
- Tambah akun (nama, username, email, peran, unit), ubah peran, aktif/nonaktif.
- Token layar panggung: buat (label, berlaku 7 hari, kode pairing), cabut.

## 13. Backup & reset
- Ekspor JSON seluruh data; pulihkan dari JSON. Reset undian resmi (hapus hasil acara aktif, hadiah -> BELUM_DIMULAI,
  `eligibilityLocked=false`, stage reset) dengan alasan, hanya izin `resetOfficial`.

## 14. Log aktivitas
- Kategori: AUTH, EVENT, PARTICIPANT, PRIZE, DRAW, WINNER, ATTENDANCE, SETTINGS, SYSTEM. Disimpan maks 600 terbaru (lama).

## 15. Tampilan layar
- Live Stage `/stage/{event}`: Reel atau Box 3D per hadiah, popup pemenang (Reel), rekap pemenang, audio (Aktifkan Audio Panggung).
- Heartbeat layar -> Control Center menampilkan "N layar panggung terhubung".

## UI yang harus tetap
Semua halaman/komponen tampil sama; toast sukses/gagal untuk setiap aksi; skeleton saat memuat halaman.
