# One command: story.json -> finished 9:16 Zack-style short.
#   .\make.ps1 stories\round-windows.json
#   .\make.ps1 stories\round-windows.json -StillsOnly   # quality-check stills, no full render
param(
  [Parameter(Mandatory = $true)][string]$Story,
  [switch]$StillsOnly
)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$slug = (Get-Content $Story -Raw | ConvertFrom-Json).slug
$whisperPy = Join-Path $env:USERPROFILE '.ai-video-editor\venv\Scripts\python.exe'

if (-not (Test-Path public\ph\hangar_interior_2k.hdr)) {
  Write-Host "[0/5] fetching CC0 Poly Haven HDRIs/textures"
  py tools\fetch_assets.py
}

Write-Host "[1/5] voice (Kokoro)"
& .\.venv\Scripts\python.exe tools\voice.py $Story
if (-not $?) { exit 1 }

Write-Host "[2/5] word timings (faster-whisper)"
if (Test-Path $whisperPy) { & $whisperPy tools\timings.py $slug } else { Write-Host "  faster-whisper not found: keeping estimated timings" }

Write-Host "[3/5] sound effects"
if (-not (Test-Path public\sfx\music.wav)) { & .\.venv\Scripts\python.exe tools\sfx.py }

Write-Host "[4/5] quality-check stills -> out\$slug\stills"
node tools\stills.mjs $slug
if ($StillsOnly) { exit 0 }

Write-Host "[5/5] render -> out\$slug\$slug.mp4"
$props = '{"slug":"' + $slug + '"}'
npx remotion render src/index.ts ZackShort "out/$slug/$slug.mp4" --props=$props --gl=angle --codec=h264 --crf=20 --concurrency=2 --timeout=180000
Copy-Item "out/$slug/$slug.mp4" (Join-Path (Split-Path $PSScriptRoot -Parent) "$slug.mp4") -Force
Write-Host "saved -> $(Split-Path $PSScriptRoot -Parent)$slug.mp4"
