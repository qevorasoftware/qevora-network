<#
.SYNOPSIS
  Qevora Network — stop local services (spec §10).
  Stops only Qevora-managed processes (pnpm dev / next / node api / edge).
  Never deletes user data during normal stop.
#>
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'

Write-Host '=== Qevora Network stop ===' -ForegroundColor Cyan

$targets = @('pnpm', 'next-server', 'next dev')
$stopped = @()

foreach ($name in $targets) {
    Get-Process -Name $name -ErrorAction SilentlyContinue |
        ForEach-Object {
            try {
                Stop-Process -Id $_.Id -Force
                $stopped += "$name (PID $($_.Id))"
            } catch {
                # Process may have already exited.
            }
        }
}

# Also stop API/edge node processes whose command line mentions qevora.
Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" |
    Where-Object { $_.CommandLine -match 'qevora|apps/(api|edge)' } |
    ForEach-Object {
        try {
            Stop-Process -Id $_.ProcessId -Force
            $stopped += "node api/edge (PID $($_.ProcessId))"
        } catch {
            # Already exited.
        }
    }

if ($stopped.Count -gt 0) {
    Write-Host 'Stopped:' -ForegroundColor Green
    $stopped | ForEach-Object { Write-Host "  - $_" -ForegroundColor Green }
} else {
    Write-Host 'No Qevora processes were running.' -ForegroundColor Yellow
}

Write-Host 'Local data under .data/ was preserved.' -ForegroundColor Green
