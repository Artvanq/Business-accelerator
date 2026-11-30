@echo off
setlocal
cd /d "%~dp0"

set "CHROME_EXE=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME_EXE%" set "CHROME_EXE=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME_EXE%" set "CHROME_EXE=%LocalAppData%\Google\Chrome\Application\chrome.exe"

if not exist "%CHROME_EXE%" (
  echo Google Chrome not found.
  pause
  exit /b 1
)

set "PROFILE_DIR=%~dp0data\chrome-agent-profile"
if not exist "%PROFILE_DIR%" mkdir "%PROFILE_DIR%"

powershell -NoProfile -Command "$c = Test-NetConnection -ComputerName 127.0.0.1 -Port 9222 -InformationLevel Quiet -WarningAction SilentlyContinue; if ($c) { exit 0 } else { exit 1 }"
if errorlevel 1 (
  start "" "%CHROME_EXE%" --remote-debugging-port=9222 --user-data-dir="%PROFILE_DIR%" --no-first-run "http://127.0.0.1:4173"
)
endlocal
