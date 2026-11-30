#requires -Version 5.1
[CmdletBinding()]
param(
    [ValidateRange(1, 65535)]
    [int] $Port = 4173,
    [string] $DataDirectory,
    [ValidateRange(1, 300)]
    [int] $RestartDelaySeconds = 5,
    [ValidateRange(0, 10000)]
    [int] $MaxRestarts = 0
)

$nodePath = (Get-Command node.exe -CommandType Application -ErrorAction Stop | Select-Object -First 1).Source
$serverPath = Join-Path $PSScriptRoot 'server.mjs'
$previousPort = $env:BUSINESS_PORT
$previousDataDirectory = $env:BUSINESS_DATA_DIR
$restartCount = 0

try {
    $env:BUSINESS_PORT = [string] $Port
    if ($DataDirectory) {
        $env:BUSINESS_DATA_DIR = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($DataDirectory)
    }
    while ($true) {
        & $nodePath $serverPath
        $serverExit = $LASTEXITCODE
        if ($serverExit -in @(0, 2) -or ($MaxRestarts -gt 0 -and $restartCount -ge $MaxRestarts)) {
            exit $serverExit
        }
        $restartCount += 1
        Write-Warning "Business server exited ($serverExit). Restart $restartCount in $RestartDelaySeconds seconds."
        Start-Sleep -Seconds $RestartDelaySeconds
    }
} finally {
    $env:BUSINESS_PORT = $previousPort
    $env:BUSINESS_DATA_DIR = $previousDataDirectory
}
