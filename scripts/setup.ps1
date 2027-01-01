<#
.SYNOPSIS
  Qevora Network — first-time setup (spec §10).
  Checks prerequisites, installs dependencies, creates .env from .env.example,
  and runs database migrations. Never modifies system settings automatically.
#>
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'

Write-Host '=== Qevora Network setup ===' -ForegroundColor Cyan

# 1. Prerequisite checks (doctor logic, inline)
$missing = @()
foreach ($cmd in @('node', 'git')) {
    if (-not (Get-Command $cmd -ErrorAction SilentlyContinue)) { $missing += $cmd }
}
if ($missing.Count -gt 0) {
    Write-Host "Missing prerequisites: $($missing -join ', ')." -ForegroundColor Red
    Write-Host 'Install them first (Node.js 20+ from https://nodejs.org, Git for Windows), then re-run setup.ps1.' -ForegroundColor Red
    exit 1
}

# 2. pnpm via Corepack
if (-not (Get-Command pnpm -ErrorAction SilentlyContinue)) {
    Write-Host 'Enabling pnpm via Corepack…' -ForegroundColor Yellow
    corepack enable
    corepack prepare pnpm@9.15.0 --activate
}

# 3. .env from .env.example (only when appropriate — never overwrite existing)
if (-not (Test-Path .env)) {
    if (Test-Path .env.example) {
        Copy-Item .env.example .env
        Write-Host 'Created .env from .env.example.' -ForegroundColor Green
        Write-Host 'IMPORTANT: set a strong SESSION_SECRET in .env (generate with the command in the file).' -ForegroundColor Yellow
    } else {
        Write-Host 'Warning: .env.example not found; skipping .env creation.' -ForegroundColor Yellow
    }
} else {
    Write-Host '.env already exists; leaving it untouched.' -ForegroundColor Green
}

# 4. Install dependencies (lockfile-pinned)
Write-Host 'Installing dependencies (pnpm install)…' -ForegroundColor Yellow
pnpm install --frozen-lockfile

# 5. Build the API (migrations run automatically on first API start)
Write-Host 'Building the API…' -ForegroundColor Yellow
pnpm --filter @qevora/api run build

Write-Host ''
Write-Host 'Setup complete. Start the platform with: pnpm dev (or scripts\start.ps1)' -ForegroundColor Green
Write-Host 'Migrations run automatically when the API starts.' -ForegroundColor Green
