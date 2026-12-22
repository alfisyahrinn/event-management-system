@echo off
rem Buka Live Stage di Chrome dengan suara langsung aktif (tanpa perlu klik "Aktifkan Audio Panggung").
rem Ganti EVENT di bawah kalau acaranya beda, mis. evt_town_hall_2027.
set EVENT=evt_akhir_tahun_2026
set URL=http://localhost:3000/#/stage/%EVENT%

set CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe
if not exist "%CHROME%" set CHROME=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe
if not exist "%CHROME%" set CHROME=%LocalAppData%\Google\Chrome\Application\chrome.exe
if not exist "%CHROME%" (
  echo Chrome tidak ditemukan. Install Google Chrome dulu.
  pause
  exit /b 1
)

rem Profil terpisah: setting suara ini hanya berlaku kalau Chrome dibuka sebagai jendela baru,
rem jadi tidak tercampur dengan Chrome yang sudah terbuka. --start-fullscreen = layar penuh (tekan F11 untuk keluar).
start "" "%CHROME%" --user-data-dir="%LocalAppData%\PIM-LiveStage-Chrome" --autoplay-policy=no-user-gesture-required --start-fullscreen --no-first-run "%URL%"
