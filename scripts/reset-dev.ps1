<#
.SYNOPSIS
  Qevora Network — destructive development reset (spec §10).
  WARNING: This deletes ALL local data (.data/), including databases,
  uploaded sites and object storage. It is intended for local development
  only. Never run on a machine serving real user data.
#>
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'

Write-Host '=== Qevora Network development reset ===' -ForegroundColor Red
Write-Host 'WARNING: This permanently deletes all local Qevora data in .data/.' -ForegroundColor Red
$confirm = Read-Host 'Type RESET to confirm (anything else aborts)'

if ($confirm -ne 'RESET') {
    Write-Host 'Aborted. No files were changed.' -ForegroundColor Yellow
    exit 0
}

if (Test-Path .data) {
    Remove-Item -Recurse -Force .data
    Write-Host 'Deleted .data/ (database, object store, site files).' -ForegroundColor Yellow
} else {
    Write-Host '.data/ did not exist; nothing to delete.' -ForegroundColor Yellow
}

Write-Host 'Re-running setup to restore a clean local environment…' -ForegroundColor Yellow
& (Join-Path $PSScriptRoot 'setup.ps1')

Write-Host 'Development environment reset complete.' -ForegroundColor Green
