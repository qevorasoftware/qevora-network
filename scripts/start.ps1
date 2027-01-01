<#
.SYNOPSIS
  Qevora Network — start local services (spec §10).
  Starts API (4000), dashboard (3000) and edge router (8080) in the background.
  Uses pnpm dev. Stops nothing; use stop.ps1 to stop.
#>
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'

Write-Host '=== Qevora Network start ===' -ForegroundColor Cyan

if (-not (Test-Path .env)) {
    Write-Host '.env not found. Run setup.ps1 first.' -ForegroundColor Red
    exit 1
}

# Prerequisites
foreach ($cmd in @('node', 'pnpm')) {
    if (-not (Get-Command $cmd -ErrorAction SilentlyContinue)) {
        Write-Host "Missing prerequisite: $cmd. Run doctor.ps1 and setup.ps1 first." -ForegroundColor Red
        exit 1
    }
}

Write-Host 'Starting API, dashboard and edge router (dev mode)…' -ForegroundColor Yellow
Start-Process -FilePath 'pnpm' -ArgumentList 'dev' -NoNewWindow -PassThru |
    Select-Object Id, ProcessName | Format-Table

Write-Host ''
Write-Host 'Endpoints:' -ForegroundColor Green
Write-Host '  Dashboard : http://localhost:3000'
Write-Host '  API       : http://localhost:4000'
Write-Host '  Edge      : http://localhost:8080  (dashboard + preview + domain routing)'
Write-Host '  Swagger   : http://localhost:4000/api/docs'
Write-Host ''
Write-Host 'Local mode: no public DNS/SSL is configured. Stop with scripts\stop.ps1.' -ForegroundColor Yellow
