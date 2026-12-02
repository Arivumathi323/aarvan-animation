# Setting up the RTX 3050 laptop

The RTX laptop makes Blender hero shots practical in **Cycles** (real ray tracing): estimated ~8–20 s/frame vs ~157 s on the Intel laptop. Run the speed test (step 6) to replace these estimates with real numbers.

## 1. Drivers and power
- Install the latest **NVIDIA Studio driver** (nvidia.com → Drivers → "Studio").
- Render plugged in, on the "Best performance" power mode. Laptop GPUs slow down a lot on battery or when hot.

## 2. Tools (once)
| Tool | Get it |
|---|---|
| Git | `winget install Git.Git` |
| Node.js 20+ | `winget install OpenJS.NodeJS.LTS` |
| Python 3.12 | `winget install Python.Python.3.12` |
| ffmpeg | `winget install Gyan.FFmpeg` |
| Blender 5.3 | blender.org (default install path: `C:\Program Files\Blender Foundation\Blender 5.3\`) |
| Claude Code | claude.com/claude-code (the `aarvan-story-shorts` skill works here too) |

## 3. The project
```powershell
cd D:\
git clone https://github.com/Arivumathi323/aarvan-animation.git
cd aarvan-animation
npm install
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install kokoro-onnx soundfile numpy
py tools\fetch_assets.py
```
Voice model files → `voice-models\` (`kokoro-v1.0.onnx`, `voices-v1.0.bin`) from the kokoro-onnx GitHub release "model-files-v1.0". Or copy the folder from the Intel laptop.

## 4. Word timings (optional but better)
Install faster-whisper in any venv and point `make.ps1`'s `$whisperPy` at it, or copy `~\.ai-video-editor\venv` via the ai-editor setup.

## 5. Check the GPU is visible to Blender
```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --factory-startup --python-expr "import bpy; p=bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type='OPTIX'; p.get_devices(); print('OPTIX', [d.name for d in p.devices if d.type=='OPTIX'])"
```
It should print the RTX 3050. An empty list means the driver needs updating.

## 6. Speed test (same shot as on the Intel laptop)
```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --factory-startup -P blender\render_shot.py -- blender-demo skyBreakup --engine CYCLES --gpu --preview
```
(Needs `public\blender-demo\` copied from the Intel laptop, or any story's `timing.json`.) The last line prints seconds per frame. Send that number back so the skill's timings get updated.

## 7. Make videos
```powershell
.\make.ps1 stories\<slug>.json -StillsOnly -Gpu   # preview, stills
.\make.ps1 stories\<slug>.json -Gpu               # final: hero shots in Cycles on the GPU
```
Watch VRAM: laptop 3050s have 4–6 GB. Keep textures at 2K and simulations moderate; if Blender reports "out of memory", lower `--samples` or the HDRI to 2K.
