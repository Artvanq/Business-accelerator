@echo off
setlocal
cd /d "%~dp0"

:: 1. Start Business OS server in background if port 4173 is not listening
powershell -NoProfile -Command "if (Test-NetConnection 127.0.0.1 -Port 4173 -InformationLevel Quiet -WarningAction SilentlyContinue) { exit 0 } else { exit 1 }"
if errorlevel 1 (
  start "" /b powershell -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "%~dp0run-business.ps1"
  timeout /t 2 /nobreak >nul
)

:: 2. Start persistent Agent Chrome on port 9229 (127.0.0.1 IPv4, dedicated profile) & connect chrome-devtools MCP
powershell -NoProfile -Command "$up = $false; try { $v = Invoke-RestMethod -Uri 'http://127.0.0.1:9229/json/version' -TimeoutSec 2; if ($v.Browser) { $up = $true } } catch {}; if (-not $up) { $chrome = @(\"$env:PROGRAMFILES\Google\Chrome\Application\chrome.exe\",\"${env:PROGRAMFILES(X86)}\Google\Chrome\Application\chrome.exe\",\"$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe\") | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1; if ($chrome) { $prof = Join-Path '%~dp0' 'data\agent-chrome'; New-Item -ItemType Directory -Force -Path $prof | Out-Null; Start-Process $chrome -ArgumentList '--remote-debugging-address=127.0.0.1','--remote-debugging-port=9229',\"--user-data-dir=$prof\",'--no-first-run','--no-default-browser-check' } }"
powershell -NoProfile -Command "$agy = (Get-Command agy -ErrorAction SilentlyContinue | Select-Object -First 1).Source; if (-not $agy) { $f = Join-Path $env:LOCALAPPDATA 'agy\bin\agy.exe'; if (Test-Path $f) { $agy = $f } }; if ($agy) { $list = (& $agy mcp list 2>&1) -join \"`n\"; if ($list -notmatch 'chrome-devtools' -or $list -notmatch '--browserUrl=http://127\.0\.0\.1:9229') { & $agy mcp remove chrome-devtools 2>$null | Out-Null; & $agy mcp add chrome-devtools -- npx -y chrome-devtools-mcp@latest --browserUrl=http://127.0.0.1:9229 2>$null | Out-Null } }"

:: 3. Open Business OS in default browser
start "" "http://127.0.0.1:4173"
endlocal
