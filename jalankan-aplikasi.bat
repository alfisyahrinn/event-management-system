@echo off
title PIM Event - JANGAN DITUTUP
cd /d "%~dp0"

rem Satu klik: server aplikasi (port 8000) + server realtime (Reverb, port 8080).
rem Pastikan MySQL (FlyEnv / Laragon) sudah menyala dan file .env sudah diisi.

if not exist public\build\manifest.json (
  echo Membangun tampilan pertama kali, mohon tunggu...
  call npm run build
)

start "PIM - Realtime (Reverb)" cmd /k "php artisan reverb:start --host=127.0.0.1 --port=8080"
start "" /min cmd /c "timeout /t 5 /nobreak >nul & start http://127.0.0.1:8000/login"

:ulang
php artisan serve --host=0.0.0.0 --port=8000
echo.
echo Server berhenti. Tekan tombol apa saja untuk menjalankan lagi.
pause >nul
goto ulang
