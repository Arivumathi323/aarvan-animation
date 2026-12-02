import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Cam } from '../models/Env';
import { FilmLook, HDRI, Ocean } from '../engine/World';
import { softPuff, useHDR, useTex, waveNormals } from '../engine/assets';
import { add3, clamp, cue, easeIn, easeOut, lerp, lerp3, ramp, rng, shake } from '../lib';
import type { SceneProps } from './types';

// The Great Molasses Flood, Boston, 15 Jan 1919 — stories/molasses-flood.json
// Real scale in metres: the tank was 15 m (50 ft) tall and 27 m (90 ft) across.

const dist = (a: number[], b: number[] = [0, 0, 0]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const lin = (x: number) => x;
const SKY = 'ph/kloofendal_overcast_puresky_4k.hdr';
const R = 13.5;
const H = 15;
type V3 = [number, number, number];

const Sun: React.FC<{ pos: V3; color?: string; intensity?: number; size?: number }> = ({ pos, color = '#eef2f6', intensity = 1.4, size = 40 }) => (
  <directionalLight position={pos} color={color} intensity={intensity} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004}
    shadow-camera-left={-size} shadow-camera-right={size} shadow-camera-top={size} shadow-camera-bottom={-size} shadow-camera-far={300} />
);

// ---------- materials ----------
// NOTE: material.envMapIntensity is ignored when lighting comes from scene.environment (three r163+),
// so molasses gets its own envMap to keep the bright overcast sky from mirroring white off it.
const useMolasses = (rotY: number, env = 0.45, extra: THREE.MeshPhysicalMaterialParameters = {}) => {
  const hdr = useHDR(SKY);
  return useMemo(() => {
    const m = new THREE.MeshPhysicalMaterial({
      color: '#3f1c08', roughness: 0.2, metalness: 0, clearcoat: 0.8, clearcoatRoughness: 0.08, side: THREE.DoubleSide,
      envMap: hdr, envMapIntensity: env, ...extra,
    });
    m.envMapRotation.set(0, rotY, 0);
    return m;
  }, [hdr, rotY, env]);
};

/** InstancedMesh from a memoised list of transforms */
type Item = { p: V3; r?: V3; s?: V3 };
const Inst: React.FC<{ geo: THREE.BufferGeometry; mat: THREE.Material; items: Item[]; cast?: boolean }> = ({ geo, mat, items, cast }) => {
  const mesh = useMemo(() => {
    const m = new THREE.InstancedMesh(geo, mat, Math.max(1, items.length));
    const o = new THREE.Object3D();
    items.forEach((it, i) => {
      o.position.set(...it.p); o.rotation.set(...(it.r ?? [0, 0, 0])); o.scale.set(...(it.s ?? [1, 1, 1])); o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.count = items.length;
    m.instanceMatrix.needsUpdate = true;
    m.castShadow = !!cast; m.receiveShadow = true;
    return m;
  }, [geo, mat, items, cast]);
  return <primitive object={mesh} />;
};

const box = new THREE.BoxGeometry(1, 1, 1);

// ---------- set pieces ----------
/** brick building, front face toward local +z, sitting on y=0 */
const Building: React.FC<{ pos: V3; rotY?: number; w: number; h: number; d?: number; seed?: number; tint?: string }> = ({ pos, rotY = 0, w, h, d = 10, seed = 1, tint = '#ffffff' }) => {
  const rep: [number, number] = [Math.max(1, w / 2.2), Math.max(1, h / 2.2)];
  const map = useTex('ph/red_brick_03_Diffuse_2k.jpg', { repeat: rep });
  const nor = useTex('ph/red_brick_03_nor_gl_2k.jpg', { repeat: rep });
  const rough = useTex('ph/red_brick_03_Rough_2k.jpg', { repeat: rep });
  const mats = useMemo(() => ({
    brick: new THREE.MeshStandardMaterial({ map, normalMap: nor, roughnessMap: rough, color: tint, roughness: 1 }),
    glass: new THREE.MeshPhysicalMaterial({ color: '#0e1317', roughness: 0.06, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.03 }),
    frame: new THREE.MeshStandardMaterial({ color: '#d7d0c2', roughness: 0.7 }),
    stone: new THREE.MeshStandardMaterial({ color: '#b9b2a6', roughness: 0.85 }),
  }), [map, nor, rough, tint]);
  const parts = useMemo(() => {
    const r = rng(seed);
    const frames: Item[] = [], glass: Item[] = [], stone: Item[] = [];
    const floors = Math.max(1, Math.floor((h - 1.2) / 3.3));
    const cols = Math.max(1, Math.floor(w / 2.6));
    const z = d / 2;
    for (let f = 0; f < floors; f++) {
      for (let c = 0; c < cols; c++) {
        const x = -w / 2 + (c + 0.5) * (w / cols);
        if (f === 0) {
          if (r() < 0.25) continue;
          glass.push({ p: [x, 1.55, z + 0.05], s: [w / cols - 0.7, 2.3, 0.06] });
          frames.push({ p: [x, 1.55, z + 0.03], s: [w / cols - 0.45, 2.55, 0.06] });
          continue;
        }
        const y = 1.2 + f * 3.3 + 1.1;
        if (y + 1 > h - 0.6) continue;
        glass.push({ p: [x, y, z + 0.05], s: [1.05, 1.75, 0.06] });
        frames.push({ p: [x, y, z + 0.03], s: [1.3, 2.0, 0.06] });
        stone.push({ p: [x, y - 1.05, z + 0.1], s: [1.5, 0.14, 0.24] });
        stone.push({ p: [x, y + 1.08, z + 0.06], s: [1.45, 0.22, 0.12] });
      }
    }
    stone.push({ p: [0, h - 0.25, z + 0.3], s: [w + 0.5, 0.5, 0.7] });
    stone.push({ p: [0, 3.05, z + 0.12], s: [w + 0.1, 0.3, 0.26] });
    return { frames, glass, stone };
  }, [w, h, d, seed]);
  return (
    <group position={pos} rotation={[0, rotY, 0]}>
      <mesh position={[0, h / 2, 0]} scale={[w, h, d]} geometry={box} material={mats.brick} castShadow receiveShadow />
      <Inst geo={box} mat={mats.frame} items={parts.frames} />
      <Inst geo={box} mat={mats.glass} items={parts.glass} />
      <Inst geo={box} mat={mats.stone} items={parts.stone} cast />
    </group>
  );
};

/** a row of buildings along local x (fronts face +z) */
const Row: React.FC<{ pos: V3; rotY: number; from: number; to: number; seed: number; d?: number }> = ({ pos, rotY, from, to, seed, d = 10 }) => {
  const list = useMemo(() => {
    const r = rng(seed);
    const out: { x: number; w: number; h: number; tint: string }[] = [];
    let x = from;
    while (x < to) {
      const w = 8 + r() * 6;
      out.push({ x: x + w / 2, w, h: 9 + Math.floor(r() * 3) * 3.3 + r() * 1.2, tint: ['#ffffff', '#e8d8cc', '#d9c2b0', '#f2e6dc'][Math.floor(r() * 4)] });
      x += w + 0.05;
    }
    return out;
  }, [from, to, seed]);
  return (
    <group position={pos} rotation={[0, rotY, 0]}>
      {list.map((b, i) => <Building key={i} pos={[b.x, 0, -d / 2]} w={b.w} h={b.h} d={d} seed={seed * 31 + i} tint={b.tint} />)}
    </group>
  );
};

const Street: React.FC<{ pos?: V3; w: number; l: number; wet?: number }> = ({ pos = [0, 0, 0], w, l, wet = 0 }) => {
  const rep: [number, number] = [w / 2.5, l / 2.5];
  const map = useTex('ph/cobblestone_01_Diffuse_2k.jpg', { repeat: rep });
  const nor = useTex('ph/cobblestone_01_nor_gl_2k.jpg', { repeat: rep });
  const rough = useTex('ph/cobblestone_01_Rough_2k.jpg', { repeat: rep });
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ map, normalMap: nor, roughnessMap: rough, roughness: 1 - wet * 0.5, color: '#bfb8b0' }), [map, nor, rough, wet]);
  return (
    <mesh position={pos} rotation={[-Math.PI / 2, 0, 0]} material={mat} receiveShadow>
      <planeGeometry args={[w, l]} />
    </mesh>
  );
};

/** Boston Elevated Railway: riveted steel deck on columns, running along local z.
 *  tilt(z) bends a column toward +z (radians) — used when the wave hits it. */
const ElRail: React.FC<{ pos: V3; rotY?: number; from: number; to: number; deckY?: number; span?: number; tilt?: (z: number) => number }> = ({
  pos, rotY = 0, from, to, deckY = 6.5, span = 9, tilt = () => 0,
}) => {
  const steel = useMemo(() => new THREE.MeshStandardMaterial({ color: '#3d4740', metalness: 0.55, roughness: 0.55 }), []);
  const wood = useMemo(() => new THREE.MeshStandardMaterial({ color: '#4a3a2c', roughness: 0.9 }), []);
  const rail = useMemo(() => new THREE.MeshStandardMaterial({ color: '#9a9ea2', metalness: 0.9, roughness: 0.3 }), []);
  const joints = useMemo(() => { const j: number[] = []; for (let z = from; z <= to + 0.01; z += span) j.push(z); return j; }, [from, to, span]);
  const top = (z: number) => { const a = tilt(z); return { z: z + Math.sin(a) * deckY, y: deckY * Math.cos(a) }; };
  return (
    <group position={pos} rotation={[0, rotY, 0]}>
      {joints.map((z) => {
        const a = tilt(z);
        return [-2, 2].map((x) => (
          <group key={`${z}${x}`} position={[x, 0, z]} rotation={[a, 0, 0]}>
            <mesh position={[0, deckY / 2, 0]} scale={[0.5, deckY, 0.5]} geometry={box} material={steel} castShadow />
            <mesh position={[0, 0.15, 0]} scale={[1.0, 0.3, 1.0]} geometry={box} material={steel} />
            <mesh position={[0, deckY - 0.4, 0]} scale={[0.7, 0.8, 0.7]} geometry={box} material={steel} />
          </group>
        ));
      })}
      {joints.slice(0, -1).map((z, i) => {
        const a = top(z), b = top(joints[i + 1]);
        const len = Math.hypot(b.z - a.z, b.y - a.y);
        const ang = Math.atan2(b.y - a.y, b.z - a.z);
        return (
          <group key={z} position={[0, (a.y + b.y) / 2, (a.z + b.z) / 2]} rotation={[-ang, 0, 0]}>
            {[-2, 2].map((x) => <mesh key={x} position={[x, 0.2, 0]} scale={[0.45, 1.2, len + 0.02]} geometry={box} material={steel} castShadow />)}
            <mesh position={[0, -0.25, 0]} scale={[4.2, 0.18, len]} geometry={box} material={steel} castShadow />
            {Array.from({ length: Math.floor(len / 0.7) }, (_, k) => (
              <mesh key={k} position={[0, 0.85, -len / 2 + 0.35 + k * 0.7]} scale={[3.4, 0.18, 0.25]} geometry={box} material={wood} castShadow />
            ))}
            {[-0.72, 0.72].map((x) => <mesh key={`r${x}`} position={[x, 1.0, 0]} scale={[0.1, 0.14, len]} geometry={box} material={rail} />)}
          </group>
        );
      })}
    </group>
  );
};

/** the molasses tank: riveted steel courses painted brown, with leak stains.
 *  gap = half-angle (rad) of the wall left open around +z (the burst section is drawn separately). */
const Tank: React.FC<{ gap?: number; stains?: boolean }> = ({ gap = 0, stains = true }) => {
  const mats = useMemo(() => ({
    paint: new THREE.MeshPhysicalMaterial({ color: '#4b2f1f', roughness: 0.62, metalness: 0.3, clearcoat: 0.15, side: THREE.DoubleSide }),
    rivet: new THREE.MeshStandardMaterial({ color: '#3f281b', roughness: 0.45, metalness: 0.5 }),
    seam: new THREE.MeshStandardMaterial({ color: '#3a2417', roughness: 0.6, metalness: 0.35 }),
    concrete: new THREE.MeshStandardMaterial({ color: '#8d8a84', roughness: 0.95 }),
    stain: new THREE.MeshPhysicalMaterial({ color: '#1c0b03', roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.1, transparent: true, opacity: 0.85 }),
  }), []);
  const rivetGeo = useMemo(() => new THREE.SphereGeometry(0.04, 8, 5), []);
  const COURSES = [0.35, 2.9, 5.45, 8.0, 10.55, 13.1, 14.8];
  const items = useMemo(() => {
    const out: Item[] = [], seams: Item[] = [], st: Item[] = [];
    const inGap = (a: number) => gap > 0 && Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < gap;
    const put = (a: number, y: number) => { if (!inGap(a)) out.push({ p: [Math.sin(a) * (R + 0.02), y, Math.cos(a) * (R + 0.02)], r: [0, a, 0], s: [1, 1, 0.55] }); };
    for (const y of COURSES) {
      for (let a = 0; a < Math.PI * 2; a += 0.12 / R) { put(a, y + 0.06); put(a, y - 0.06); }
    }
    const nV = 28;
    for (let k = 0; k < nV; k++) {
      const a = (k / nV) * Math.PI * 2 + 0.11;
      for (let y = 0.4; y < H - 0.3; y += 0.14) put(a, y);
      if (!inGap(a)) seams.push({ p: [Math.sin(a) * (R + 0.012), H / 2, Math.cos(a) * (R + 0.012)], r: [0, a, 0], s: [0.07, H, 0.02] });
    }
    if (stains) {
      const r = rng(77);
      for (let i = 0; i < 90; i++) {
        const a = r() * Math.PI * 2;
        if (inGap(a)) continue;
        const y0 = COURSES[Math.floor(r() * 5)];
        const len = 0.6 + r() * r() * 5;
        st.push({ p: [Math.sin(a) * (R + 0.03), Math.max(len / 2, y0 - len / 2), Math.cos(a) * (R + 0.03)], r: [0, a, 0], s: [0.05 + r() * 0.16, Math.min(len, y0), 0.01] });
      }
    }
    return { rivets: out, seams, stains: st };
  }, [gap, stains]);
  const wall = useMemo(() => new THREE.CylinderGeometry(R, R, H, 128, 1, true, gap, Math.PI * 2 - gap * 2), [gap]);
  const ring = useMemo(() => new THREE.CylinderGeometry(R + 0.01, R + 0.01, 0.07, 128, 1, true, gap, Math.PI * 2 - gap * 2), [gap]);
  return (
    <group>
      <mesh geometry={wall} position={[0, H / 2, 0]} material={mats.paint} castShadow receiveShadow />
      {COURSES.map((y) => <mesh key={y} geometry={ring} position={[0, y, 0]} material={mats.seam} />)}
      <mesh position={[0, H + 0.9, 0]} material={mats.paint} castShadow>
        <coneGeometry args={[R + 0.15, 1.8, 128, 1, true]} />
      </mesh>
      <mesh position={[0, 0.25, 0]} material={mats.concrete} receiveShadow>
        <cylinderGeometry args={[R + 0.7, R + 0.9, 0.5, 96]} />
      </mesh>
      <Inst geo={rivetGeo} mat={mats.rivet} items={items.rivets} />
      <Inst geo={box} mat={mats.seam} items={items.seams} />
      <Inst geo={box} mat={mats.stain} items={items.stains} />
    </group>
  );
};

/** a wave of molasses travelling toward +z: crest with an overhanging lip, long tail behind.
 *  front = z of the leading face, W = width (x), L = tail length, Hc = crest height. */
const MolassesWave: React.FC<{ t: number; front: number; W: number; L: number; Hc: number; taper?: boolean; mat: THREE.Material }> = ({ t, front, W, L, Hc, taper, mat }) => {
  const NU = 64, NV = 56;
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NU * NV * 3), 3));
    const idx: number[] = [];
    for (let i = 0; i < NU - 1; i++) for (let j = 0; j < NV - 1; j++) {
      const a = i * NV + j, b = (i + 1) * NV + j;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    g.setIndex(idx);
    return g;
  }, []);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < NU; i++) {
    const x = -W / 2 + (i / (NU - 1)) * W;
    const edge = taper ? clamp(1 - Math.pow(Math.abs(x) / (W / 2), 3)) : 1;
    const hx = Hc * edge * (1 + 0.1 * Math.sin(0.45 * x + 1.3 * t) + 0.05 * Math.sin(1.7 * x - 2.1 * t));
    for (let j = 0; j < NV; j++) {
      const s = j / (NV - 1);
      let z: number, y: number;
      if (s < 0.68) {
        const u = s / 0.68;
        z = -L * (1 - u);
        y = hx * (0.35 + 0.65 * Math.pow(u, 2.6));
      } else {
        const u = (s - 0.68) / 0.32;
        y = hx * (1 - u);
        z = 0.38 * hx * Math.sin(Math.PI * Math.sqrt(u)) * (1 - u * 0.6);
      }
      const churn = Math.sin(1.1 * x + 4 * t + s * 9) * 0.25 * s + Math.sin(2.7 * x - 6 * t + s * 17) * 0.1;
      pos.setXYZ(i * NV + j, x, Math.max(0, y + churn * 0.4 * edge), front + z + churn * edge);
    }
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return <mesh geometry={geo} material={mat} castShadow receiveShadow />;
};

/** dark syrup spray and blobs flung off the crest */
const Spray: React.FC<{ t: number; at: V3; W: number; Hc: number; seed?: number; count?: number }> = ({ t, at, W, Hc, seed = 3, count = 40 }) => {
  const tex = useMemo(() => softPuff(), []);
  const ps = useMemo(() => { const r = rng(seed); return Array.from({ length: count }, () => ({ x: r() - 0.5, ph: r(), s: 0.6 + r() * 1.4, up: r() })); }, [seed, count]);
  return (
    <group position={at}>
      {ps.map((p, i) => {
        const k = (t * 0.9 + p.ph) % 1;
        return (
          <sprite key={i} position={[p.x * W, Hc * (0.85 + p.up * 0.35) + Math.sin(k * Math.PI) * 1.2, 0.8 + k * 2.2]} scale={p.s * (0.8 + k)}>
            <spriteMaterial map={tex} color="#2a1206" transparent opacity={0.75 * (1 - k)} depthWrite={false} />
          </sprite>
        );
      })}
    </group>
  );
};

const Barrel: React.FC<{ pos: V3; rot?: V3; s?: number }> = ({ pos, rot = [0, 0, 0], s = 1 }) => {
  const geo = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 16; i++) { const y = -0.45 + (i / 16) * 0.9; pts.push(new THREE.Vector2(0.3 + 0.05 * Math.cos((y / 0.45) * Math.PI / 2), y)); }
    return new THREE.LatheGeometry(pts, 32);
  }, []);
  return (
    <group position={pos} rotation={rot} scale={s}>
      <mesh geometry={geo} castShadow><meshStandardMaterial color="#6b4a2b" roughness={0.8} side={THREE.DoubleSide} /></mesh>
      {[-0.3, 0.3].map((y) => <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.345, 0.02, 8, 32]} /><meshStandardMaterial color="#2b2b2b" metalness={0.8} roughness={0.4} /></mesh>)}
    </group>
  );
};

const Wheel: React.FC<{ pos: V3; rot?: V3 }> = ({ pos, rot = [0, 0, 0] }) => (
  <group position={pos} rotation={rot}>
    <mesh castShadow><torusGeometry args={[0.75, 0.06, 10, 48]} /><meshStandardMaterial color="#4a3422" roughness={0.85} /></mesh>
    {Array.from({ length: 12 }, (_, i) => (
      <mesh key={i} rotation={[0, 0, (i / 12) * Math.PI]} castShadow><boxGeometry args={[1.45, 0.05, 0.05]} /><meshStandardMaterial color="#5a4029" roughness={0.85} /></mesh>
    ))}
    <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.12, 0.12, 0.2, 16]} /><meshStandardMaterial color="#3a2a1c" /></mesh>
  </group>
);

/** the North End around the tank: harbour behind, el-railway in front, warehouses either side */
const TankYard: React.FC<{ t: number; rail?: boolean }> = ({ t, rail = true }) => (
  <>
    <Ocean y={-0.6} t={t} color="#1b2a31" />
    <Street pos={[0, 0, 40]} w={240} l={114} />
    {rail && <ElRail pos={[0, 0, 19]} rotY={Math.PI / 2} from={-80} to={80} />}
    <Building pos={[-36, 0, 2]} rotY={0.25} w={22} h={11} d={16} seed={4} tint="#d8c4b4" />
    <Building pos={[31, 0, 5]} rotY={-0.35} w={14} h={12.5} d={12} seed={9} />
    <Building pos={[52, 0, 0]} rotY={-0.5} w={18} h={9.5} d={14} seed={12} tint="#e8d8cc" />
  </>
);

// ---------- 1/2. The tank by the harbour ----------
const MolassesTank: React.FC<SceneProps> = ({ t, dur }) => {
  const p = ramp(t, 0, dur, lin);
  const base = lerp3([-42, 3.2, 62], [-34, 2.6, 51], p);
  const look: V3 = [0, 7.5, 0];
  return (
    <>
      <Cam pos={base} look={look} fov={44} />
      <HDRI file={SKY} rotY={0.8} env={0.85} bg={0.5} />
      <fog attach="fog" args={['#aeb6bc', 60, 260]} />
      <Sun pos={[-30, 60, 25]} intensity={1.3} size={60} />
      <Tank />
      <TankYard t={t} />
      <FilmLook focus={dist(base, [0, 6, 0])} range={40} bokeh={1.2} contrast={0.14} sat={-0.08} />
    </>
  );
};

// ---------- 3. Close-up: molasses drips down the brown paint ----------
const MolassesLeak: React.FC<SceneProps> = ({ t, dur, line, start }) => {
  const p = ramp(t, 0, dur, lin);
  const base = lerp3([0.9, 2.5, R + 4.6], [0.45, 2.35, R + 2.7], p);
  const look: V3 = [0, 2.2, R];
  const leakAt = cue(line, start, 'leaked');
  const mat = useMolasses(0.8, 0.6);
  const drips = useMemo(() => {
    const r = rng(5);
    return Array.from({ length: 14 }, (_, i) => ({ x: -2.2 + i * 0.32 + (r() - 0.5) * 0.25, delay: r() * 2.5, speed: 0.08 + r() * 0.3, w: 0.02 + r() * 0.025, max: 0.5 + r() * 2.2 }));
  }, []);
  const seamY = 2.96;
  return (
    <>
      <Cam pos={base} look={look} fov={40} />
      <HDRI file={SKY} rotY={0.8} env={0.8} bg={0.5} />
      <Sun pos={[-12, 25, 30]} intensity={1.2} size={10} />
      <Tank />
      <TankYard t={t} rail={false} />
      {drips.map((d, i) => {
        const len = Math.max(0.001, Math.min(d.max, (t - leakAt * 0.3 - d.delay) * d.speed + 0.1));
        const bead = 0.8 + 0.2 * Math.sin(t * 2 + i);
        return (
          <group key={i} position={[d.x, seamY - 0.06, Math.sqrt(R * R - d.x * d.x) + 0.035]}>
            <mesh position={[0, -len / 2, 0]} scale={[d.w, len, d.w * 0.6]} material={mat}><capsuleGeometry args={[1, 1, 4, 10]} /></mesh>
            <mesh position={[0, -len, 0.005]} scale={[d.w * 1.6 * bead, d.w * 2.1 * bead, d.w * 1.2]} material={mat}><sphereGeometry args={[1, 16, 12]} /></mesh>
          </group>
        );
      })}
      <FilmLook focus={dist(base, look)} range={0.9} bokeh={4} contrast={0.16} sat={0} />
    </>
  );
};

// ---------- 4. Rivets shoot out, the tank bursts ----------
const GAP = 0.42;
const MolassesBurst: React.FC<SceneProps> = ({ t, dur, line, start }) => {
  const shotAt = cue(line, start, 'shot');
  const burstAt = cue(line, start, 'burst');
  const p = ramp(t, 0, dur, lin);
  const base = lerp3([-24, 2.6, 52], [-19, 2.2, 45], p);
  const cam = add3(add3(base, shake(t, shotAt, 0.06, 1.2)), shake(t, burstAt, 0.45, 1.6));
  const look: V3 = [0, 6.5, 10];
  const mat = useMolasses(0.8, 0.45);
  const rivets = useMemo(() => {
    const r = rng(17);
    return Array.from({ length: 46 }, () => {
      const a = (r() - 0.5) * 2 * GAP;
      return { a, y: 0.6 + r() * 9, when: r(), v: 22 + r() * 18, up: (r() - 0.3) * 6, side: (r() - 0.5) * 8 };
    });
  }, []);
  const tb = Math.max(0, t - burstAt);
  const panels = 5;
  const level = H * (1 - 0.55 * ramp(tb, 0, 4, easeOut)) - 0.5;
  const front = R - 1 + 16 * Math.pow(tb, 0.75);
  const flash = t > burstAt ? Math.exp(-tb * 4) : 0;
  return (
    <>
      <Cam pos={cam} look={look} fov={46} />
      <HDRI file={SKY} rotY={0.8} env={0.85} bg={0.5} />
      <fog attach="fog" args={['#aeb6bc', 60, 260]} />
      <Sun pos={[-30, 60, 25]} intensity={1.3} size={60} />
      <Tank gap={GAP} />
      {/* the burst section of the wall: hinged steel plates that tear outward */}
      {Array.from({ length: panels }, (_, i) => {
        const w = (2 * GAP) / panels;
        const ac = -GAP + (i + 0.5) * w;
        const tilt = ramp(t, burstAt + i * 0.04, burstAt + 1.1 + Math.abs(i - 2) * 0.15, easeIn) * (1.45 + 0.12 * i);
        const geo = new THREE.CylinderGeometry(R, R, H, 12, 1, true, -w / 2, w);
        geo.translate(0, H / 2, -R);
        return (
          <group key={i} position={[Math.sin(ac) * R, 0.5 * tilt, Math.cos(ac) * R + tilt * 1.5]} rotation={[0, ac, 0]}>
            <group rotation={[tilt, (i - 2) * 0.08 * tilt, (i - 2) * 0.05 * tilt]}>
              <mesh geometry={geo} castShadow>
                <meshPhysicalMaterial color="#4b2f1f" roughness={0.62} metalness={0.3} side={THREE.DoubleSide} />
              </mesh>
            </group>
          </group>
        );
      })}
      {/* molasses inside, dropping as it pours out */}
      <mesh position={[0, level, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mat}><circleGeometry args={[R - 0.05, 64]} /></mesh>
      {tb > 0 && (
        <>
          <MolassesWave t={t} front={front} W={2 * R * Math.sin(GAP) * 1.6 + 8 * tb} L={front - 4} Hc={lerp(11, 6.5, ramp(tb, 0, 3))} taper mat={mat} />
          <Spray t={t} at={[0, 0, front]} W={10 + 6 * tb} Hc={lerp(11, 6.5, ramp(tb, 0, 3))} />
          <pointLight position={[0, 4, R + 3]} intensity={flash * 60} color="#ffd2a0" distance={30} />
        </>
      )}
      {/* rivets fired like bullets, with hot tracer streaks */}
      {rivets.map((rv, i) => {
        const t0 = shotAt + rv.when * Math.max(0.4, burstAt - shotAt);
        const lt = t - t0;
        if (lt < 0 || lt > 1.6) return null;
        const out = rv.v * lt;
        const px = Math.sin(rv.a) * (R + out) + Math.cos(rv.a) * rv.side * lt;
        const pz = Math.cos(rv.a) * (R + out) - Math.sin(rv.a) * rv.side * lt;
        const py = rv.y + rv.up * lt - 4.9 * lt * lt;
        const yaw = rv.a + Math.atan2(rv.side, rv.v);
        const glow = Math.max(0, 1 - lt / 0.35);
        return (
          <group key={i} position={[px, Math.max(0.05, py), pz]} rotation={[0, yaw, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.05, 0.05, 0.12, 8]} /><meshStandardMaterial color="#6b5a4c" metalness={0.8} roughness={0.35} /></mesh>
            {glow > 0 && (
              <mesh position={[0, 0, -2.25]}>
                <boxGeometry args={[0.09, 0.09, 4.5]} />
                <meshBasicMaterial color={new THREE.Color('#ffc890').multiplyScalar(3)} transparent opacity={glow} toneMapped={false} depthWrite={false} />
              </mesh>
            )}
          </group>
        );
      })}
      <TankYard t={t} />
      <FilmLook focus={dist(base, [0, 5, R + 4])} range={34} bokeh={1.6} contrast={0.16} sat={-0.05} bloom={0.8} />
    </>
  );
};

// ---------- 5. The wave tears through the street ----------
const STREET_W = 16;
const MolassesWaveScene: React.FC<SceneProps> = ({ t, dur, line, start }) => {
  const bendAt = cue(line, start, 'bending');
  const front = lerp(-62, -3.5, ramp(t, 0, dur, lin));
  const p = ramp(t, 0, dur, lin);
  const base = lerp3([1.2, 1.6, 4.5], [0.6, 1.35, 8.5], p);
  const k = 0.03 + 0.12 * ramp(t, 1, dur);
  const cam = add3(add3(base, [Math.sin(t * 61) * k, Math.sin(t * 47 + 1) * k, 0]), shake(t, bendAt, 0.25, 2));
  const look: V3 = [0, 5.2, -30];
  const mat = useMolasses(2.4, 0.45);
  const Hc = 8.5;
  const bendK = ramp(t, bendAt - 1.6, bendAt + 0.4);
  const tilt = (z: number) => (z < front - 2 ? Math.min(0.42, (front - 2 - z) * 0.03) * (0.35 + 0.65 * bendK) : 0);
  // a timber paving-yard shed in the street that gets crushed and carried away
  const shedZ = -22;
  const hitShed = Math.max(0, front - (shedZ - 2));
  const crush = clamp(hitShed / 6);
  const debris = useMemo(() => {
    const r = rng(41);
    return Array.from({ length: 12 }, () => ({ x: (r() - 0.5) * 13, back: r() * 3.5, s: 0.6 + r() * 0.9, spin: [r() * 4, r() * 4, r() * 4] as V3, kind: r() < 0.3 ? 'barrel' : 'plank' }));
  }, []);
  return (
    <>
      <Cam pos={cam} look={look} fov={56} />
      <HDRI file={SKY} rotY={2.4} env={0.85} bg={0.5} />
      <fog attach="fog" args={['#8d959b', 40, 170]} />
      <Sun pos={[-20, 50, -10]} intensity={1.2} size={45} />
      <Street pos={[0, 0, -40]} w={STREET_W + 4} l={160} />
      <Row pos={[-STREET_W / 2, 0, 0]} rotY={Math.PI / 2} from={-14} to={110} seed={5} />
      <Row pos={[STREET_W / 2, 0, 0]} rotY={-Math.PI / 2} from={-110} to={14} seed={8} />
      <ElRail pos={[3.8, 0, 0]} from={-100} to={14} tilt={tilt} />
      {/* shed */}
      <group position={[-4.2, -crush * 2.2, shedZ + hitShed * 0.85]} rotation={[-crush * 0.9, crush * 0.4, crush * 0.3]}>
        <mesh position={[0, 1.4, 0]} castShadow><boxGeometry args={[3.2, 2.8, 4]} /><meshStandardMaterial color="#6e5a44" roughness={0.9} /></mesh>
        <mesh position={[0, 3.05, 0]} rotation={[0, 0, Math.PI / 4]} castShadow><boxGeometry args={[2.4, 2.4, 4.2]} /><meshStandardMaterial color="#3d3a37" roughness={0.8} /></mesh>
      </group>
      <Wheel pos={[3.0, 0.75, -40 + Math.max(0, front + 40) * 0.9]} rot={[0, Math.PI / 2, t * 3 * clamp((front + 42) / 4)]} />
      <MolassesWave t={t} front={front} W={STREET_W + 1.5} L={60} Hc={Hc} mat={mat} />
      <Spray t={t} at={[0, 0, front]} W={STREET_W} Hc={Hc} count={50} />
      {debris.map((d, i) => {
        const y = Hc * (0.8 + 0.12 * Math.sin(t * 2 + i)) * (1 - d.back / 8);
        const rot: V3 = [d.spin[0] * t, d.spin[1] * t, d.spin[2] * t];
        const pos: V3 = [d.x, y, front - d.back];
        return d.kind === 'barrel'
          ? <Barrel key={i} pos={pos} rot={rot} s={d.s} />
          : <mesh key={i} position={pos} rotation={rot} scale={[2.6 * d.s, 0.12, 0.3]} castShadow><boxGeometry /><meshStandardMaterial color="#7a6146" roughness={0.9} /></mesh>;
      })}
      <FilmLook focus={dist(base, [0, 4, front])} range={12} bokeh={1.6} contrast={0.18} sat={-0.05} />
    </>
  );
};

// ---------- 6. The owl explains: warm + pushed = runny, cold = glue ----------
const MolassesThicken: React.FC<SceneProps> = ({ t, dur, line, start }) => {
  const coldAt = cue(line, start, 'cold');
  const glueAt = cue(line, start, 'glue');
  const k = ramp(t, coldAt - 0.2, glueAt + 0.3);
  // flow speed: fast and runny, then it slows almost to a stop as it cools; travel = integral of speed
  const speed = (x: number) => lerp(5.5, 0.12, ramp(x, coldAt - 0.2, glueAt + 0.3));
  let travel = 0;
  for (let x = 0; x < t; x += 1 / 60) travel += speed(x) / 60;
  const p = ramp(t, 0, dur, lin);
  const base = lerp3([-2.6, 7.2, 13], [-1.6, 5.6, 8.5], p);
  const look: V3 = [1.2, 0.6, -14];
  const level = 1.05;
  const nmap = useMemo(() => { const n = waveNormals().clone(); n.repeat.set(9, 18); n.needsUpdate = true; return n; }, []);
  nmap.offset.set(0, travel * 0.06);
  const mat = useMolasses(2.4, 0.28, { side: THREE.FrontSide, normalMap: nmap, clearcoat: 0.6 });
  mat.roughness = lerp(0.1, 0.42, k);
  mat.clearcoatRoughness = lerp(0.04, 0.35, k);
  mat.normalScale.setScalar(lerp(0.9, 0.25, k));
  mat.color.set('#4a1d05').lerp(new THREE.Color('#4a3020'), k);
  const streaks = useMemo(() => {
    const r = rng(13);
    return Array.from({ length: 220 }, () => ({ x: -6.8 + r() * 13.6, z0: r(), w: 0.8 + r() * 1.0 }));
  }, []);
  const warm = new THREE.Color('#ff8a2a'), cold = new THREE.Color('#79d4ff');
  const col = warm.clone().lerp(cold, k).multiplyScalar(2.6);
  const len = 0.3 + speed(t) * 0.3;
  return (
    <>
      <Cam pos={base} look={look} fov={50} />
      <HDRI file={SKY} rotY={2.4} env={0.8} bg={0.5} />
      <fog attach="fog" args={['#8d959b', 40, 160]} />
      <Sun pos={[-25, 45, 40]} intensity={1.1} size={40} />
      <Street pos={[0, 0, -40]} w={STREET_W + 4} l={160} />
      <Row pos={[-STREET_W / 2, 0, 0]} rotY={Math.PI / 2} from={-20} to={110} seed={6} />
      <Row pos={[STREET_W / 2, 0, 0]} rotY={-Math.PI / 2} from={-110} to={20} seed={3} />
      <ElRail pos={[3.8, 0, 0]} from={-100} to={20} tilt={(z) => (z < -10 ? 0.12 + 0.05 * Math.sin(z) : 0)} />
      <mesh position={[0, level, -40]} rotation={[-Math.PI / 2, 0, 0]} material={mat} receiveShadow><planeGeometry args={[STREET_W + 2, 160]} /></mesh>
      <Barrel pos={[-4.5, level - 0.1, -6]} rot={[1.3, 0.4, 0.2]} />
      <Barrel pos={[-2.2, level + 0.05, -15]} rot={[1.5, 1.2, 0]} s={1.1} />
      <Wheel pos={[2.0, level + 0.2, -9]} rot={[0.3, 0.9, 0.1]} />
      <mesh position={[-5.5, level + 0.1, -3]} rotation={[0.1, 0.6, 0.15]} castShadow><boxGeometry args={[2.8, 0.14, 0.3]} /><meshStandardMaterial color="#7a6146" roughness={0.9} /></mesh>
      {/* flow streaks: warm orange and racing, then icy blue and nearly frozen */}
      {streaks.map((s, i) => {
        const span = 38;
        const z = -32 + ((((s.z0 * span + travel) % span) + span) % span);
        return (
          <mesh key={i} position={[s.x, level + 0.03, z]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.09 * s.w, len * s.w, 1]}>
            <planeGeometry />
            <meshBasicMaterial color={col} transparent opacity={0.85} toneMapped={false} depthWrite={false} />
          </mesh>
        );
      })}
      <FilmLook focus={dist(base, [0, level, -6])} range={10} bokeh={1.8} bloom={1.0} contrast={0.16} sat={0} />
    </>
  );
};

// ---------- 7. Today: a warm summer street that still smelled sweet ----------
const MolassesToday: React.FC<SceneProps> = ({ t, dur }) => {
  const p = ramp(t, 0, dur, lin);
  const base = lerp3([-0.8, 1.7, 10], [-0.2, 1.9, 2], p);
  const look: V3 = [0.6, 3.4, -40];
  const tex = useMemo(() => softPuff(), []);
  const motes = useMemo(() => { const r = rng(9); return Array.from({ length: 90 }, () => ({ x: (r() - 0.5) * 12, y: r() * 6, z: -2 - r() * 30, s: 0.05 + r() * 0.12, ph: r() * 6 })); }, []);
  return (
    <>
      <Cam pos={base} look={look} fov={50} />
      <HDRI file="ph/belfast_sunset_puresky_2k.hdr" rotY={1.4} env={0.55} bg={0.5} />
      <fog attach="fog" args={['#d8a77a', 40, 200]} />
      <Sun pos={[-8, 9, -60]} color="#ffb36b" intensity={1.9} size={40} />
      <Street pos={[0, 0, -40]} w={STREET_W + 4} l={160} />
      <Row pos={[-STREET_W / 2, 0, 0]} rotY={Math.PI / 2} from={-20} to={110} seed={5} />
      <Row pos={[STREET_W / 2, 0, 0]} rotY={-Math.PI / 2} from={-110} to={20} seed={8} />
      {motes.map((m, i) => (
        <sprite key={i} position={[m.x + Math.sin(t * 0.4 + m.ph) * 0.3, (m.y + t * 0.18) % 6 + 0.3, m.z]} scale={m.s}>
          <spriteMaterial map={tex} color={new THREE.Color('#ffc477').multiplyScalar(2.2)} transparent opacity={0.6} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
        </sprite>
      ))}
      <FilmLook focus={dist(base, [0, 2, -12])} range={14} bokeh={2.2} bloom={0.9} contrast={0.15} sat={0.12} />
    </>
  );
};

// owl hook: the calm tank by the harbour, before anything happens (blurred behind the owl)
const OwlHookTank: React.FC<SceneProps> = (p) => <MolassesTank {...p} t={p.t + 2} dur={p.dur + 8} />;

export const molassesFloodScenes: Record<string, React.FC<SceneProps>> = {
  owlHook: OwlHookTank,
  molassesTank: MolassesTank,
  molassesLeak: MolassesLeak,
  molassesBurst: MolassesBurst,
  molassesWave: MolassesWaveScene,
  molassesThicken: MolassesThicken,
  molassesToday: MolassesToday,
};
