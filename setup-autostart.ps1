#requires -Version 5.1
[CmdletBinding()]
param(
    [switch] $Uninstall,
    [switch] $Status,
    [ValidateRange(1, 65535)]
    [int] $Port = 4173
)

$startupDir = [Environment]::GetFolderPath('Startup')
if (-not $startupDir -and $env:APPDATA) {
    $startupDir = Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs\Startup'
}
if (-not $startupDir) {
    throw 'Could not determine Windows Startup directory.'
}
$shortcutPath = Join-Path $startupDir 'BusinessOS.lnk'
$runnerPath = Join-Path $PSScriptRoot 'run-business.ps1'

if ($Status) {
    if (Test-Path $shortcutPath) {
        Write-Host "Autostart: ENABLED ($shortcutPath)" -ForegroundColor Green
    } else {
        Write-Host "Autostart: DISABLED" -ForegroundColor Yellow
    }
    exit 0
}

if ($Uninstall) {
    if (Test-Path $shortcutPath) {
        Remove-Item -Path $shortcutPath -Force
        Write-Host "BusinessOS autostart removed." -ForegroundColor Yellow
    } else {
        Write-Host "BusinessOS autostart was not installed."
    }
    exit 0
}

if (-not (Test-Path $runnerPath)) {
    throw "run-business.ps1 not found at $runnerPath"
}

$wsh = New-Object -ComObject WScript.Shell
$shortcut = $wsh.CreateShortcut($shortcutPath)
$shortcut.TargetPath = (Get-Command powershell.exe -CommandType Application | Select-Object -First 1).Source
$shortcut.Arguments = "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$runnerPath`" -Port $Port"
$shortcut.WorkingDirectory = $PSScriptRoot
$shortcut.Description = "Business OS Command Center (http://127.0.0.1:$Port)"
$shortcut.Save()

Write-Host "BusinessOS autostart installed: $shortcutPath" -ForegroundColor Green
Write-Host "The server will start automatically in the background on Windows logon (http://127.0.0.1:$Port)."
