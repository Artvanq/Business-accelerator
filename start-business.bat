@echo off
setlocal
cd /d "%~dp0"

:: 1. Start Business OS server in background if port 4173 is not listening
powershell -NoProfile -Command "if (Test-NetConnection 127.0.0.1 -Port 4173 -InformationLevel Quiet -WarningAction SilentlyContinue) { exit 0 } else { exit 1 }"
if errorlevel 1 (
  start "" /b powershell -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "%~dp0run-business.ps1"
  timeout /t 2 /nobreak >nul
)

:: 2. Configure agy chrome-devtools MCP in self-managed mode (no port 9222, no Zulassen popup)
powershell -NoProfile -Command "$agy = (Get-Command agy -ErrorAction SilentlyContinue | Select-Object -First 1).Source; if (-not $agy) { $f = Join-Path $env:LOCALAPPDATA 'agy\bin\agy.exe'; if (Test-Path $f) { $agy = $f } }; if ($agy) { $list = (& $agy mcp list 2>&1) -join \"`n\"; if ($list -notmatch 'chrome-devtools' -or $list -match '--autoConnect|--browserUrl') { & $agy mcp remove chrome-devtools 2>$null | Out-Null; & $agy mcp add chrome-devtools -- npx -y chrome-devtools-mcp@latest 2>$null | Out-Null } }"

:: 3. Open Business OS in default browser
start "" "http://127.0.0.1:4173"
endlocal
