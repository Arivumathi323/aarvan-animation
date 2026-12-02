# One command: story.json -> finished 9:16 Zack-style short.
#   .\make.ps1 stories\round-windows.json
#   .\make.ps1 stories\round-windows.json -StillsOnly   # quality-check stills, no full render
#   .\make.ps1 stories\round-windows.json -Gpu          # RTX laptop: hero shots in Cycles on the GPU
param(
  [Parameter(Mandatory = $true)][string]$Story,
  [switch]$StillsOnly,
  [switch]$Gpu          # RTX laptop: Blender hero shots in Cycles on the NVIDIA card (OptiX)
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

$blender = 'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe'
$heroes = (Get-Content $Story -Raw | ConvertFrom-Json).lines | Where-Object { $_.render -eq 'blender' }
$engineArgs = if ($Gpu) { @('--engine', 'CYCLES', '--gpu', '--samples', '96') } else { @() }
foreach ($h in $heroes) {
  $shot = "public\$slug\blender\$($h.scene).mp4"
  if ($StillsOnly) {
    Write-Host "[3b] Blender hero shot $($h.scene): preview (half size, every 6th frame)"
    & $blender -b --factory-startup -P blender\render_shot.py -- $slug $h.scene --preview @engineArgs | Select-String '^SHOT|Error|Traceback'
  } elseif (-not (Test-Path $shot) -or (Get-Content ($shot -replace '\.mp4$', '.json') -Raw | ConvertFrom-Json).preview) {
    Write-Host "[3b] Blender hero shot $($h.scene): full render ($(if ($Gpu) {'Cycles on the NVIDIA GPU'} else {'Eevee, ~25 s/frame on the Intel laptop'}))"
    & $blender -b --factory-startup -P blender\render_shot.py -- $slug $h.scene @engineArgs | Select-String '^SHOT|Error|Traceback'
  }
}

Write-Host "[4/5] quality-check stills -> out\$slug\stills"
node tools\stills.mjs $slug
if ($StillsOnly) { exit 0 }

Write-Host "[5/5] render -> out\$slug\$slug.mp4"
$props = '{"slug":"' + $slug + '"}'
npx remotion render src/index.ts ZackShort "out/$slug/$slug.mp4" --props=$props --gl=angle --codec=h264 --crf=20 --concurrency=$(if ($Gpu) {4} else {2}) --timeout=180000
Copy-Item "out/$slug/$slug.mp4" (Join-Path (Split-Path $PSScriptRoot -Parent) "$slug.mp4") -Force
Write-Host "saved -> $(Split-Path $PSScriptRoot -Parent)$slug.mp4"
