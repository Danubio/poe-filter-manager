<#
  Builds (or rebuilds) PoE Filter Manager's Windows exe from the source code.

  Run it by double-clicking build-exe.cmd, or from PowerShell:
    .\scripts\build-exe.ps1               # get the latest code, test, build
    .\scripts\build-exe.ps1 -NoPull       # build the code as it is on disk
    .\scripts\build-exe.ps1 -SkipTests    # skip the unit tests

  Run on its own (outside the repository), it clones the repository into
  %USERPROFILE%\poe-filter-manager first.

  The finished exe and its SHA-256 go to the "release" folder, which opens at the end.
#>
param(
  [switch]$NoPull,
  [switch]$SkipTests,
  [string]$Branch = 'main',
  [string]$Repo = 'https://github.com/Danubio/poe-filter-manager.git'
)
$ErrorActionPreference = 'Stop'

function Step($text) { Write-Host "`n== $text" -ForegroundColor Cyan }
function Fail($text) { Write-Host "`n$text" -ForegroundColor Red; exit 1 }
function Run($what) {
  # Runs a command line and stops if it fails.
  & $what[0] $what[1..($what.Length - 1)]
  if ($LASTEXITCODE -ne 0) { Fail "Failed: $($what -join ' ') (exit code $LASTEXITCODE)" }
}
function Has($cmd) { return [bool](Get-Command $cmd -ErrorAction SilentlyContinue) }

# ---------- tools ----------
Step 'Checking tools'
$missing = @()
$inRepo = Test-Path (Join-Path (Split-Path -Parent $PSScriptRoot) 'package.json')
# Git is only needed to download or update the code, not to build a ZIP copy.
if (-not (Has 'git') -and (-not $inRepo -or (Test-Path (Join-Path (Split-Path -Parent $PSScriptRoot) '.git')))) { $missing += 'Git    ->  winget install --id Git.Git -e' }
if (-not (Has 'node')) { $missing += 'Node   ->  winget install --id OpenJS.NodeJS.LTS -e' }
if ($missing.Count) {
  Fail ("Missing tools. Install them, close this window, then run the script again:`n  " + ($missing -join "`n  "))
}
$nodeMajor = [int]((node --version).TrimStart('v').Split('.')[0])
if ($nodeMajor -lt 20) { Fail "Node $(node --version) is too old. Install 20 or newer: winget install --id OpenJS.NodeJS.LTS -e" }
Write-Host "$(if (Has 'git') { (git --version) -replace 'git version ','git ' } else { 'no git (ZIP copy)' })  |  node $(node --version)"

# ---------- where the code is ----------
$here = Split-Path -Parent $PSScriptRoot
if (Test-Path (Join-Path $here 'package.json')) {
  $root = $here
} else {
  $root = Join-Path $env:USERPROFILE 'poe-filter-manager'
  if (-not (Test-Path (Join-Path $root 'package.json'))) {
    Step "Downloading the code into $root"
    Run @('git', 'clone', '--branch', $Branch, $Repo, $root)
    $NoPull = $true
  }
}
Set-Location $root
Write-Host "Code: $root"

# ---------- latest code ----------
if (-not $NoPull -and (Test-Path '.git')) {
  Step "Getting the latest code ($Branch)"
  $dirty = git status --porcelain
  if ($dirty) {
    Write-Host 'You have local changes, so the code is not updated. Building what is on disk.' -ForegroundColor Yellow
  } else {
    Run @('git', 'fetch', 'origin', $Branch)
    Run @('git', 'checkout', $Branch)
    Run @('git', 'merge', '--ff-only', "origin/$Branch")
  }
}
$commit = if (Test-Path '.git') { (git rev-parse --short HEAD) } else { 'no git' }
$version = (Get-Content package.json -Raw | ConvertFrom-Json).version
Write-Host "Version $version  |  commit $commit"

# ---------- build ----------
Step 'Installing dependencies (first time takes a few minutes)'
if (Test-Path 'package-lock.json') { Run @('npm', 'ci', '--no-audit', '--no-fund') } else { Run @('npm', 'install', '--no-audit', '--no-fund') }

if (-not $SkipTests) {
  Step 'Running tests'
  Run @('npm', 'test')
}

Step 'Building the exe'
if (Test-Path 'dist') { Remove-Item 'dist' -Recurse -Force }
Run @('npx', 'electron-builder', '--win', 'portable', '--x64')

$built = Get-ChildItem 'dist' -Filter '*portable*.exe' | Select-Object -First 1
if (-not $built) { Fail 'The build finished but no exe was found in dist.' }

# ---------- release folder ----------
$release = Join-Path $root 'release'
New-Item -ItemType Directory -Force -Path $release | Out-Null
$name = "PoE-Filter-Manager-$version-portable.exe"
$out = Join-Path $release $name
Copy-Item $built.FullName $out -Force
$hash = (Get-FileHash $out -Algorithm SHA256).Hash.ToLower()
"$hash  $name" | Set-Content (Join-Path $release 'SHA256SUMS.txt') -Encoding ascii

Step 'Done'
Write-Host "Exe:     $out"
Write-Host "SHA-256: $hash"
Write-Host "Commit:  $commit"
if ($env:OS -eq 'Windows_NT') { Start-Process explorer.exe $release }
