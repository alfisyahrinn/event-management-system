@echo off
title PIM Event - JANGAN DITUTUP
cd /d "%~dp0"
set PORT=3001
set HMR_PORT=24679
start "" /min cmd /c "timeout /t 6 /nobreak >nul & start http://localhost:3001/#/lucky-draw/control"
:ulang
call npm run dev
echo.
echo Server berhenti. Tekan tombol apa saja untuk menjalankan lagi.
pause >nul
goto ulang
