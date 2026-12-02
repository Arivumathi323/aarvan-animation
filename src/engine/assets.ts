import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { cancelRender, continueRender, delayRender, staticFile } from 'remotion';

// All file assets are preloaded OUTSIDE the 3D canvas (see usePreload in ZackShort), so the very
// first frame the canvas draws already has them. Inside the canvas, useHDR/useTex read the cache.

export const ASSETS = {
  hdr: [
    'ph/kloofendal_48d_partly_cloudy_puresky_4k.hdr',
    'ph/qwantani_dusk_2_puresky_4k.hdr',
    'ph/hangar_interior_2k.hdr',
    'ph/belfast_sunset_puresky_2k.hdr',
    'ph/kloofendal_overcast_puresky_4k.hdr',
  ],
  tex: [
    'ph/metal_plate_nor_gl_2k.jpg', 'ph/metal_plate_Rough_2k.jpg',
    'ph/red_brick_03_Diffuse_2k.jpg', 'ph/red_brick_03_nor_gl_2k.jpg', 'ph/red_brick_03_Rough_2k.jpg',
    'ph/cobblestone_01_Diffuse_2k.jpg', 'ph/cobblestone_01_nor_gl_2k.jpg', 'ph/cobblestone_01_Rough_2k.jpg',
  ],
};

const loaded = new Map<string, THREE.Texture>();
let all: Promise<void> | null = null;

const preloadAll = () => {
  if (all) return all;
  const hdr = ASSETS.hdr.map((f) =>
    new RGBELoader().loadAsync(staticFile(f)).then((t) => { t.mapping = THREE.EquirectangularReflectionMapping; loaded.set(f, t); }));
  const tex = ASSETS.tex.map((f) =>
    new THREE.TextureLoader().loadAsync(staticFile(f)).then((t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = /_Diffuse_/.test(f) ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; loaded.set(f, t);
    }));
  all = Promise.all([...hdr, ...tex]).then(() => undefined);
  return all;
};

/** call outside the canvas; returns true once every asset is in memory */
export const usePreload = () => {
  const [ready, setReady] = useState(loaded.size === ASSETS.hdr.length + ASSETS.tex.length);
  const [handle] = useState(() => (ready ? null : delayRender('preload 3D assets', { timeoutInMilliseconds: 180000 })));
  useEffect(() => {
    if (ready) return;
    preloadAll().then(() => { setReady(true); if (handle !== null) continueRender(handle); }).catch((e) => cancelRender(e));
  }, [ready, handle]);
  return ready;
};

const need = (f: string) => {
  const t = loaded.get(f);
  if (!t) throw new Error(`asset not preloaded: ${f} (add it to ASSETS)`);
  return t;
};
export const useHDR = (file: string) => need(file) as THREE.DataTexture;
/** a per-use clone so each material can have its own repeat */
const clones = new Map<string, THREE.Texture>();
export const useTex = (file: string, opts: { repeat?: [number, number] } = {}) => {
  const key = `${file}|${opts.repeat}`;
  let t = clones.get(key);
  if (!t) {
    t = need(file).clone();
    if (opts.repeat) t.repeat.set(opts.repeat[0], opts.repeat[1]);
    t.needsUpdate = true;
    clones.set(key, t);
  }
  return t;
};

// ---- procedural textures (made once, no files) ----
let softTex: THREE.Texture | null = null;
/** soft round puff for clouds, smoke and fire sprites */
export const softPuff = () => {
  if (softTex) return softTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.35, 'rgba(255,255,255,0.75)');
  grd.addColorStop(0.7, 'rgba(255,255,255,0.22)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 60; i++) {
    const a = (i * 2.399) % (Math.PI * 2), r = 20 + ((i * 37) % 30);
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = 'rgba(0,0,0,0.08)';
    g.beginPath(); g.arc(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 10 + (i % 7), 0, Math.PI * 2); g.fill();
  }
  softTex = new THREE.CanvasTexture(c);
  softTex.colorSpace = THREE.SRGBColorSpace;
  return softTex;
};

let waveTex: THREE.DataTexture | null = null;
/** tileable ocean normal map from summed sine waves */
export const waveNormals = () => {
  if (waveTex) return waveTex;
  const N = 256;
  const h = new Float32Array(N * N);
  const waves = [[1, 0, 3, 0.5], [0.7, 0.7, 5, 0.3], [-0.4, 0.9, 7, 0.22], [0.9, -0.3, 11, 0.12], [0.2, 1, 17, 0.08], [-0.8, 0.5, 23, 0.05]];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let v = 0;
    for (const [dx, dy, f, a] of waves) v += a * Math.sin(((x * dx + y * dy) / N) * Math.PI * 2 * f + f);
    h[y * N + x] = v;
  }
  const data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const l = h[y * N + ((x - 1 + N) % N)], r = h[y * N + ((x + 1) % N)];
    const d = h[((y - 1 + N) % N) * N + x], u = h[((y + 1) % N) * N + x];
    const nx = (l - r) * 2, ny = (d - u) * 2, nz = 1;
    const len = Math.hypot(nx, ny, nz);
    const i = (y * N + x) * 4;
    data[i] = ((nx / len) * 0.5 + 0.5) * 255; data[i + 1] = ((ny / len) * 0.5 + 0.5) * 255; data[i + 2] = ((nz / len) * 0.5 + 0.5) * 255; data[i + 3] = 255;
  }
  waveTex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  waveTex.wrapS = waveTex.wrapT = THREE.RepeatWrapping;
  waveTex.needsUpdate = true;
  return waveTex;
};
