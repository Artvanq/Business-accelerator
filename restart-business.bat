@echo off
setlocal
cd /d "%~dp0"

echo Stopping old Business OS server and agent-chrome...
powershell -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { ($_.Name -eq 'node.exe' -and $_.CommandLine -like '*server.mjs*') -or ($_.Name -eq 'chrome.exe' -and $_.CommandLine -like '*agent-chrome*') } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"
timeout /t 1 /nobreak >nul

echo Starting updated Business OS server...
start "" /b powershell -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "%~dp0run-business.ps1"
timeout /t 2 /nobreak >nul

echo Starting Agent Chrome on 127.0.0.1:9229 and configuring MCP...
powershell -NoProfile -Command "$chrome = @(\"$env:PROGRAMFILES\Google\Chrome\Application\chrome.exe\",\"${env:PROGRAMFILES(X86)}\Google\Chrome\Application\chrome.exe\",\"$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe\") | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1; if ($chrome) { $prof = Join-Path '%~dp0' 'data\agent-chrome'; New-Item -ItemType Directory -Force -Path $prof | Out-Null; Start-Process $chrome -ArgumentList '--remote-debugging-address=127.0.0.1','--remote-debugging-port=9229',\"--user-data-dir=$prof\",'--no-first-run','--no-default-browser-check' }"
powershell -NoProfile -Command "$agy = (Get-Command agy -ErrorAction SilentlyContinue | Select-Object -First 1).Source; if (-not $agy) { $f = Join-Path $env:LOCALAPPDATA 'agy\bin\agy.exe'; if (Test-Path $f) { $agy = $f } }; if ($agy) { & $agy mcp remove chrome-devtools 2>$null | Out-Null; & $agy mcp add chrome-devtools -- npx -y chrome-devtools-mcp@latest --browserUrl=http://127.0.0.1:9229 2>$null | Out-Null }"

echo Opening Business OS Autonomous Agent...
start "" "http://127.0.0.1:4173/#/autonomous"
endlocal
