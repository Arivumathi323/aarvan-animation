"""Render one Blender hero shot for a story line, timed to its narration.

usage (from the repo root):
  "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --factory-startup -P blender/render_shot.py -- <slug> <scene> [--engine EEVEE|CYCLES] [--samples 64] [--preview] [--gpu]

- reads public/<slug>/timing.json: the shot is exactly as long as its scene (same rule as the Remotion scenes)
- runs build(ctx) from blender/shots/<slug with - -> _>.py's function named <scene>
- renders PNGs to out/<slug>/blender/<scene>/ and encodes public/<slug>/blender/<scene>.mp4 (what Remotion plays)
- --preview: half resolution, every 6th frame, 16 samples — a quick look at timing and framing (~1/20 of the time)
- --gpu: Cycles on the NVIDIA card (OptiX, else CUDA) with the OptiX denoiser — use on the RTX 3050 laptop
"""
import importlib, json, shutil, subprocess, sys, time
from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "blender")); sys.path.insert(0, str(ROOT / "blender" / "shots"))
import lib  # noqa: E402
lib.ROOT = ROOT

args = sys.argv[sys.argv.index("--") + 1:]
slug, scene_name = args[0], args[1]
opt = lambda k, d: args[args.index(k) + 1] if k in args else d
ENGINE = opt("--engine", "EEVEE").upper()
SAMPLES = int(opt("--samples", "64"))
PREVIEW = "--preview" in args
FPS = 30

timing = json.loads((ROOT / "public" / slug / "timing.json").read_text(encoding="utf-8"))
lines = timing["lines"]
i = next(k for k, l in enumerate(lines) if l["scene"] == scene_name)
line = lines[i]
start = 0.0 if i == 0 else line["start"]
end = lines[i + 1]["start"] if i + 1 < len(lines) else timing["duration"]
frames = round(end * FPS) - round(start * FPS)


class Ctx:
    """what a shot script gets: frame count, word cues, the line"""
    fps = FPS
    def __init__(self):
        self.frames, self.line, self.start, self.dur = frames, line, start, end - start
    def cue(self, prefix, fallback=0.5):
        """frame (1-based, scene-relative) when the first word starting with prefix is spoken"""
        import re
        for w in line["words"]:
            if re.sub(r"[^a-z']", "", w["w"].lower()).startswith(prefix.lower()):
                return 1 + round((w["start"] - start) * FPS)
        return 1 + round(fallback * frames)


lib.reset()
mod = importlib.import_module(slug.replace("-", "_"))
getattr(mod, scene_name)(Ctx())

s = bpy.context.scene
s.frame_start, s.frame_end = 1, frames
s.frame_step = 6 if PREVIEW else 1
s.render.resolution_percentage = 50 if PREVIEW else 100
def use_gpu():
    """switch Cycles to the NVIDIA card (OptiX, else CUDA). Returns the backend used or None."""
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for backend in ("OPTIX", "CUDA"):
        try:
            prefs.compute_device_type = backend
            prefs.get_devices()
            gpus = [d for d in prefs.devices if d.type == backend]
            if gpus:
                for d in prefs.devices:
                    d.use = d.type == backend
                print("GPU", backend, [d.name for d in gpus])
                return backend
        except Exception as e:  # backend not available on this machine
            print("GPU", backend, "unavailable:", e)
    return None


if ENGINE == "CYCLES":
    s.render.engine = "CYCLES"
    s.cycles.samples = 16 if PREVIEW else SAMPLES; s.cycles.use_denoising = True
    backend = use_gpu() if "--gpu" in args else None
    s.cycles.device = "GPU" if backend else "CPU"
    s.cycles.denoiser = "OPTIX" if backend == "OPTIX" else "OPENIMAGEDENOISE"
    if "--gpu" in args and not backend:
        print("WARNING --gpu asked but no NVIDIA GPU found: rendering on the CPU")
else:
    s.render.engine = "BLENDER_EEVEE"; s.eevee.taa_render_samples = 16 if PREVIEW else SAMPLES

frames_dir = ROOT / "out" / slug / "blender" / scene_name
shutil.rmtree(frames_dir, ignore_errors=True); frames_dir.mkdir(parents=True)
s.render.image_settings.file_format = "PNG"
s.render.filepath = str(frames_dir / "f_")
t0 = time.time()
bpy.ops.render.render(animation=True)
took = time.time() - t0

for k, f in enumerate(sorted(frames_dir.glob("f_*.png")), 1):  # renumber 1..n (frame_step leaves gaps)
    f.rename(frames_dir / f"s_{k:04d}.png")
out = ROOT / "public" / slug / "blender" / f"{scene_name}.mp4"
out.parent.mkdir(parents=True, exist_ok=True)
in_fps = FPS / s.frame_step
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(in_fps), "-start_number", "1",
                "-pattern_type", "sequence", "-i", str(frames_dir / "s_%04d.png"),
                "-vf", f"scale=1080:1920:flags=lanczos,fps={FPS}", "-frames:v", str(frames),
                "-c:v", "libx264", "-crf", "14", "-pix_fmt", "yuv420p", str(out)], check=False)
rendered = len(list(frames_dir.glob("s_*.png")))
out.with_suffix(".json").write_text(json.dumps({"preview": PREVIEW, "engine": ENGINE, "frames": frames, "rendered": rendered,
                                                "seconds": round(took), "perFrame": round(took / max(1, rendered), 1)}))
print(f"SHOT {slug}/{scene_name}: {frames} frames ({end - start:.2f}s), rendered {rendered} in {took:.0f}s "
      f"({took / max(1, rendered):.1f}s/frame, {ENGINE}{' preview' if PREVIEW else ''}) -> {out}")
