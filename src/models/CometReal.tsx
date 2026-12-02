import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useTex } from '../engine/assets';
import { rng } from '../lib';

// de Havilland Comet 1–like airliner, v2: lathe-turned hull, BOAC-style paint
// (white top, polished aluminium belly, navy cheatline), PBR metal with real panel normals.
// Axis +x = nose. `split` 0..1 tears it in two behind the wing.

export const CUT_X = -1.4;
const R = 0.5;

// fuselage radius profile: [x, r] from tail tip to nose tip
const PROFILE: [number, number][] = [
  [-6.05, 0.06], [-5.85, 0.16], [-5.5, 0.27], [-5.0, 0.38], [-4.5, 0.46], [-4.0, 0.495], [-3.5, R],
  [3.2, R], [3.55, 0.49], [3.85, 0.46], [4.12, 0.41], [4.36, 0.34], [4.56, 0.25], [4.72, 0.15], [4.82, 0.06], [4.85, 0.0],
];
const rAt = (x: number) => {
  for (let i = 1; i < PROFILE.length; i++) if (x <= PROFILE[i][0]) {
    const [x0, r0] = PROFILE[i - 1], [x1, r1] = PROFILE[i];
    return r0 + ((x - x0) / (x1 - x0)) * (r1 - r0);
  }
  return 0;
};
/** profile points between x0..x1, as lathe (r, y) pairs (y = x along the hull) */
const section = (x0: number, x1: number, dr = 0) => {
  const pts: THREE.Vector2[] = [new THREE.Vector2(rAt(x0) + dr, x0)];
  PROFILE.forEach(([x, r]) => { if (x > x0 && x < x1) pts.push(new THREE.Vector2(r + dr, x)); });
  // extra rings on long straight runs so lighting stays smooth
  pts.push(new THREE.Vector2(rAt(x1) + dr, x1));
  return pts.sort((a, b) => a.y - b.y);
};

// phi bands (lathe angle). After the -90° z rotation: up = sin(phi) < 0
const BANDS = {
  white: [Math.PI - 0.06, Math.PI + 0.12] as const,
  stripeA: [0.06, 0.15] as const,
  stripeB: [Math.PI - 0.21, 0.15] as const,
  metal: [0.21, Math.PI - 0.42] as const,
};

const useHullMaterials = () => {
  const nor = useTex('ph/metal_plate_nor_gl_2k.jpg', { repeat: [3, 10] });
  const rough = useTex('ph/metal_plate_Rough_2k.jpg', { repeat: [3, 10] });
  return useMemo(() => {
    const ns = new THREE.Vector2(0.25, 0.25);
    return {
      white: new THREE.MeshPhysicalMaterial({ color: '#f3f3f0', roughness: 0.32, metalness: 0.05, clearcoat: 0.6, clearcoatRoughness: 0.25, side: THREE.DoubleSide }),
      metal: new THREE.MeshPhysicalMaterial({ color: '#d6d9de', roughness: 0.28, metalness: 0.92, side: THREE.DoubleSide }),
      navy: new THREE.MeshPhysicalMaterial({ color: '#14305c', roughness: 0.3, metalness: 0.1, clearcoat: 0.8, side: THREE.DoubleSide }),
      glass: new THREE.MeshPhysicalMaterial({ color: '#0a1018', roughness: 0.04, metalness: 0.2, clearcoat: 1 }),
      dark: new THREE.MeshStandardMaterial({ color: '#1a1c20', roughness: 0.7, metalness: 0.4 }),
      inside: new THREE.MeshStandardMaterial({ color: '#2b2622', roughness: 0.9, side: THREE.BackSide }),
    };
  }, [nor, rough]);
};
type Mats = ReturnType<typeof useHullMaterials>;

const Hull: React.FC<{ x0: number; x1: number; m: Mats }> = ({ x0, x1, m }) => {
  const geos = useMemo(() => {
    const pts = section(x0, x1);
    const g = (b: readonly [number, number]) => new THREE.LatheGeometry(pts, 48, b[0], b[1]);
    return { white: g(BANDS.white), a: g(BANDS.stripeA), b: g(BANDS.stripeB), metal: g(BANDS.metal), inner: new THREE.LatheGeometry(section(x0, x1, -0.02), 48) };
  }, [x0, x1]);
  return (
    <group rotation={[0, 0, -Math.PI / 2]}>
      <mesh geometry={geos.white} material={m.white} castShadow receiveShadow />
      <mesh geometry={geos.a} material={m.navy} castShadow />
      <mesh geometry={geos.b} material={m.navy} castShadow />
      <mesh geometry={geos.metal} material={m.metal} castShadow receiveShadow />
      <mesh geometry={geos.inner} material={m.inside} />
    </group>
  );
};

const Windows: React.FC<{ x0: number; x1: number; m: Mats }> = ({ x0, x1, m }) => {
  const xs: number[] = [];
  for (let x = x0; x <= x1; x += 0.36) xs.push(x);
  const y = 0.13, z = Math.sqrt(R * R - y * y);
  const tilt = Math.atan2(y, z);
  return (
    <>
      {xs.map((x) =>
        [1, -1].map((s) => (
          <mesh key={`${x}${s}`} position={[x, y, s * (z + 0.004)]} rotation={[s * -tilt, s < 0 ? Math.PI : 0, 0]} material={m.glass}>
            <boxGeometry args={[0.15, 0.17, 0.012]} />
          </mesh>
        )),
      )}
    </>
  );
};

const extrude = (pts: [number, number][], depth: number, plan: boolean) => {
  const s = new THREE.Shape();
  pts.forEach(([a, b], i) => (i ? s.lineTo(a, plan ? -b : b) : s.moveTo(a, plan ? -b : b)));
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.02, bevelSegments: 3, curveSegments: 4 });
};

/** jagged torn skin at the cut */
const Torn: React.FC<{ dir: 1 | -1; m: Mats }> = ({ dir, m }) => {
  const shards = useMemo(() => {
    const r = rng(dir > 0 ? 17 : 29);
    return Array.from({ length: 26 }, (_, i) => ({ a: (i / 26) * Math.PI * 2 + r() * 0.1, l: 0.06 + r() * 0.3, w: 0.08 + r() * 0.07, bend: (r() - 0.5) * 0.7 }));
  }, [dir]);
  return (
    <group position={[CUT_X, 0, 0]}>
      {shards.map((s, i) => (
        <group key={i} rotation={[s.a, 0, 0]}>
          <mesh position={[dir * s.l * 0.45, R - 0.005, 0]} rotation={[0, s.bend, dir * 0.25]} material={Math.sin(s.a) < -0.1 ? m.white : m.metal}>
            <boxGeometry args={[s.l, 0.012, s.w]} />
          </mesh>
        </group>
      ))}
      {/* dark interior ring + dangling wires */}
      <mesh rotation={[0, Math.PI / 2, 0]}><ringGeometry args={[R * 0.6, R * 0.97, 40]} /><meshStandardMaterial color="#141210" roughness={1} side={THREE.DoubleSide} /></mesh>
      {Array.from({ length: 7 }, (_, i) => (
        <mesh key={'w' + i} position={[dir * 0.12, -0.2 + i * 0.06, -0.2 + i * 0.07]} rotation={[0.3 * i, 0, Math.PI / 2 + dir * 0.4]}>
          <cylinderGeometry args={[0.008, 0.008, 0.35, 5]} /><meshStandardMaterial color={['#b03a2e', '#2e4bb0', '#d4b23a'][i % 3]} roughness={0.6} />
        </mesh>
      ))}
    </group>
  );
};

export const CometReal: React.FC<{ split?: number; wingFlex?: number; breathe?: number }> = ({ split = 0, wingFlex = 0, breathe = 1 }) => {
  const m = useHullMaterials();
  const geo = useMemo(() => ({
    // Comet 1: 20° swept wing, engines buried in the roots
    wingR: extrude([[1.0, 0.42], [-1.0, 0.42], [-2.55, 4.9], [-1.95, 4.9]], 0.07, true),
    wingL: extrude([[1.0, -0.42], [-1.95, -4.9], [-2.55, -4.9], [-1.0, -0.42]], 0.07, true),
    fin: extrude([[-4.0, 0.25], [-5.35, 0.25], [-5.9, 1.95], [-5.45, 1.95]], 0.05, false),
    stabR: extrude([[-4.7, 0.18], [-5.45, 0.18], [-5.9, 1.75], [-5.55, 1.75]], 0.04, true),
    stabL: extrude([[-4.7, -0.18], [-5.55, -1.75], [-5.9, -1.75], [-5.45, -0.18]], 0.04, true),
    screen: new THREE.LatheGeometry(section(3.95, 4.3, 0.006), 48, Math.PI * 1.5 - 0.55, 1.1),
  }), []);
  const torn = split > 0.001;
  const s = split;
  return (
    <group>
      {/* FRONT: nose, cabin, wings — dives nose-down and rolls */}
      <group position={[s * 1.7, -s * 1.3, s * 0.3]} rotation={[s * 0.35, 0, -s * 0.6]}>
        <group scale={[1, breathe, breathe]}>
          <Hull x0={CUT_X} x1={4.85} m={m} />
          <mesh geometry={geo.screen} rotation={[0, 0, -Math.PI / 2]} material={m.glass} />
          <Windows x0={CUT_X + 0.3} x1={3.1} m={m} />
          {torn && <Torn dir={-1} m={m} />}
        </group>
        <group position={[0, -0.3, 0]}>
          <group rotation={[-wingFlex, 0, 0]}><mesh geometry={geo.wingR} material={m.metal} castShadow receiveShadow /></group>
          <group rotation={[wingFlex, 0, 0]}><mesh geometry={geo.wingL} material={m.metal} castShadow receiveShadow /></group>
          {/* buried engine intakes + exhausts */}
          {[0.68, 1.2, -0.68, -1.2].map((z) => (
            <group key={z}>
              <mesh position={[1.02, 0.05, z]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.6]} material={m.dark}><cylinderGeometry args={[0.15, 0.15, 0.12, 24]} /></mesh>
              <mesh position={[-1.08, 0.05, z]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.65]} material={m.dark}><cylinderGeometry args={[0.11, 0.13, 0.2, 20]} /></mesh>
            </group>
          ))}
        </group>
      </group>
      {/* REAR: tail section — pitches up, falls and tumbles */}
      <group position={[-s * 2.6, -s * 2.4, -s * 0.6]} rotation={[-s * 0.7, s * 0.35, s * 1.2]}>
        <group scale={[1, breathe, breathe]}>
          <Hull x0={-6.05} x1={CUT_X} m={m} />
          <Windows x0={-3.6} x1={CUT_X - 0.25} m={m} />
          {torn && <Torn dir={1} m={m} />}
        </group>
        <mesh geometry={geo.fin} position={[0, 0, -0.025]} material={m.white} castShadow />
        <mesh geometry={geo.stabR} position={[0, 0.02, 0]} material={m.metal} castShadow />
        <mesh geometry={geo.stabL} position={[0, 0.02, 0]} material={m.metal} castShadow />
      </group>
    </group>
  );
};

/** metal skin fragments thrown out of the break; t = seconds since the break */
export const Shrapnel: React.FC<{ t: number; seed?: number }> = ({ t, seed = 3 }) => {
  const m = useHullMaterials();
  const parts = useMemo(() => {
    const r = rng(seed);
    return Array.from({ length: 55 }, () => ({
      v: [(r() - 0.6) * 5, (r() - 0.35) * 4, (r() - 0.5) * 5], w: [r() * 9, r() * 9, r() * 9], s: 0.04 + r() * 0.2, white: r() > 0.5,
    }));
  }, [seed]);
  if (t <= 0) return null;
  return (
    <group position={[CUT_X, 0, 0]}>
      {parts.map((p, i) => (
        <mesh key={i} position={[p.v[0] * t - 1.5 * t * t * 0.3, p.v[1] * t - 2.2 * t * t, p.v[2] * t]} rotation={[p.w[0] * t, p.w[1] * t, p.w[2] * t]} material={p.white ? m.white : m.metal}>
          <boxGeometry args={[p.s, 0.01, p.s * 0.6]} />
        </mesh>
      ))}
    </group>
  );
};
