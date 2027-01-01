<#
.SYNOPSIS
  Qevora Network — environment diagnostics (spec §10).
  Checks prerequisites and reports actionable next steps. Makes no changes.
#>
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
Write-Host '=== Qevora Network doctor ===' -ForegroundColor Cyan

$problems = @()
$notes = @()

# Node.js
$node = Get-Command node -ErrorAction SilentlyContinue
if ($node) {
    Write-Host "[ok] Node.js $((node --version))" -ForegroundColor Green
} else {
    $problems += 'Node.js 20+ is not installed. Install from https://nodejs.org/ then re-run.'
}

# Git
$git = Get-Command git -ErrorAction SilentlyContinue
if ($git) {
    Write-Host "[ok] Git $($git.Source)" -ForegroundColor Green
} else {
    $problems += 'Git is not installed. Install Git for Windows, then re-run.'
}

# pnpm via Corepack
$pnpm = Get-Command pnpm -ErrorAction SilentlyContinue
if ($pnpm) {
    Write-Host "[ok] pnpm $((pnpm --version))" -ForegroundColor Green
} else {
    $notes += 'pnpm not found. Run: corepack enable && corepack prepare pnpm@9.15.0 --activate'
}

# Docker (needed from Milestone 3 onward for containerized runtimes)
$docker = Get-Command docker -ErrorAction SilentlyContinue
if ($docker) {
    Write-Host "[ok] Docker detected" -ForegroundColor Green
} else {
    $notes += 'Docker not found. Required from Milestone 3 (containerized static runtime). Install Docker Desktop + WSL2.'
}

# .env
if (Test-Path .env) {
    Write-Host '[ok] .env exists' -ForegroundColor Green
} else {
    $notes += 'No .env found. Run setup.ps1 to create it from .env.example.'
}

Write-Host ''
if ($problems.Count -gt 0) {
    Write-Host 'Problems found:' -ForegroundColor Red
    $problems | ForEach-Object { Write-Host "  - $_" -ForegroundColor Red }
} else {
    Write-Host 'All critical prerequisites are present.' -ForegroundColor Green
}
if ($notes.Count -gt 0) {
    Write-Host 'Notes:' -ForegroundColor Yellow
    $notes | ForEach-Object { Write-Host "  - $_" -ForegroundColor Yellow }
}

if ($problems.Count -gt 0) { exit 1 } else { exit 0 }
