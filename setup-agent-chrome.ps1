#requires -Version 5.1
[CmdletBinding()]
param(
    [int] $Port = 9222
)

$agy = (Get-Command agy -ErrorAction SilentlyContinue | Select-Object -First 1).Source
if (-not $agy) {
    $fallback = Join-Path $env:LOCALAPPDATA 'agy\bin\agy.exe'
    if (Test-Path $fallback) { $agy = $fallback }
}
if (-not $agy) {
    Write-Error 'Antigravity CLI (agy) not found. Install agy first.'
    exit 1
}

Write-Host "Configuring chrome-devtools MCP on http://127.0.0.1:$Port (no popup)..." -ForegroundColor Cyan
& $agy mcp remove chrome-devtools 2>$null | Out-Null
& $agy mcp add chrome-devtools -- npx -y chrome-devtools-mcp@latest "--browserUrl=http://127.0.0.1:$Port"

Write-Host "Starting dedicated Agent Chrome..." -ForegroundColor Green
& (Join-Path $PSScriptRoot 'start-agent-chrome.bat')
Write-Host "Done! Log into needed sites once in this Chrome window. No more 'Allow remote debugging?' popups." -ForegroundColor Green
