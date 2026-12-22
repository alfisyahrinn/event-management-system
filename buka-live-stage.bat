@echo off
rem Membuka Live Stage layar penuh di Chrome dengan suara langsung aktif.
rem 1) Di aplikasi: menu Pengguna -> Buat Token, salin tautan Live Stage.
rem 2) Tempel tautan itu di bawah ini (menggantikan URL), simpan, lalu klik dua kali file ini.
set URL=http://127.0.0.1:8000/stage/1?token=GANTI_DENGAN_TOKEN

set CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe
if not exist "%CHROME%" set CHROME=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe
if not exist "%CHROME%" set CHROME=%LocalAppData%\Google\Chrome\Application\chrome.exe
if not exist "%CHROME%" (
  echo Chrome tidak ditemukan. Install Google Chrome dulu.
  pause
  exit /b 1
)

rem Profil terpisah supaya pengaturan suara ini tidak bercampur dengan Chrome biasa.
start "" "%CHROME%" --user-data-dir="%LocalAppData%\PIM-LiveStage-Chrome" --autoplay-policy=no-user-gesture-required --start-fullscreen --no-first-run "%URL%"
