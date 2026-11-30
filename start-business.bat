@echo off
setlocal
cd /d "%~dp0"

powershell -NoProfile -Command "$c = Test-NetConnection -ComputerName 127.0.0.1 -Port 4173 -InformationLevel Quiet -WarningAction SilentlyContinue; if ($c) { exit 0 } else { exit 1 }"
if errorlevel 1 (
  start "" /b powershell -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "%~dp0run-business.ps1"
  timeout /t 2 /nobreak >nul
)

start "" "http://127.0.0.1:4173"
endlocal
