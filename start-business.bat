@echo off
setlocal
cd /d "%~dp0"

:: 1. Start Business OS server in background if port 4173 is not listening
powershell -NoProfile -Command "if (Test-NetConnection 127.0.0.1 -Port 4173 -InformationLevel Quiet -WarningAction SilentlyContinue) { exit 0 } else { exit 1 }"
if errorlevel 1 (
  start "" /b powershell -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "%~dp0run-business.ps1"
  timeout /t 2 /nobreak >nul
)

:: 2. Auto-configure agy chrome-devtools MCP on port 9222 (no popup) once if needed
powershell -NoProfile -Command "$agy = (Get-Command agy -ErrorAction SilentlyContinue | Select-Object -First 1).Source; if (-not $agy) { $f = Join-Path $env:LOCALAPPDATA 'agy\bin\agy.exe'; if (Test-Path $f) { $agy = $f } }; if ($agy) { $list = (& $agy mcp list 2>&1) -join \"`n\"; if ($list -notmatch '127\.0\.0\.1:9222') { & $agy mcp remove chrome-devtools 2>$null | Out-Null; & $agy mcp add chrome-devtools -- npx -y chrome-devtools-mcp@latest --browserUrl=http://127.0.0.1:9222 2>$null | Out-Null } }"

:: 3. Launch dedicated Agent Chrome (port 9222, persistent profile, zero popups) or fallback browser
set "CHROME_EXE=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME_EXE%" set "CHROME_EXE=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME_EXE%" set "CHROME_EXE=%LocalAppData%\Google\Chrome\Application\chrome.exe"

if exist "%CHROME_EXE%" (
  set "PROFILE_DIR=%~dp0data\chrome-agent-profile"
  if not exist "%PROFILE_DIR%" mkdir "%PROFILE_DIR%"
  start "" "%CHROME_EXE%" --remote-debugging-port=9222 --user-data-dir="%PROFILE_DIR%" --no-first-run "http://127.0.0.1:4173"
) else (
  start "" "http://127.0.0.1:4173"
)
endlocal
