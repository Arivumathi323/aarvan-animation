import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useTex } from '../engine/assets';
import { rng } from '../lib';

// Close-up of the Comet's painted fuselage skin around one almost-square window (half-size A x B).
export const A = 0.75;
export const B = 0.95;
const CR = 0.12; // tight corner radius

export const roundedRect = (a: number, b: number, r: number) => {
  const s = new THREE.Path();
  s.moveTo(-a + r, -b);
  s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r);
  s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b);
  s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r);
  s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b);
  return s;
};

const shapeFrom = (outer: THREE.Path, holes: THREE.Path[]) => {
  const s = new THREE.Shape(outer.getPoints(64));
  holes.forEach((h) => s.holes.push(new THREE.Path(h.getPoints(64))));
  return s;
};

export const SkinPanel: React.FC = () => {
  const nor = useTex('ph/metal_plate_nor_gl_2k.jpg', { repeat: [0.16, 0.16] });
  const rough = useTex('ph/metal_plate_Rough_2k.jpg', { repeat: [0.16, 0.16] });
  const geo = useMemo(() => {
    const big = new THREE.Path(); big.moveTo(-12, -12); big.lineTo(12, -12); big.lineTo(12, 12); big.lineTo(-12, 12); big.lineTo(-12, -12);
    const skin = new THREE.ExtrudeGeometry(shapeFrom(big, [roundedRect(A + 0.16, B + 0.16, CR + 0.08)]), { depth: 0.1, bevelEnabled: false, curveSegments: 32 });
    const frame = new THREE.ExtrudeGeometry(shapeFrom(roundedRect(A + 0.16, B + 0.16, CR + 0.08), [roundedRect(A, B, CR)]),
      { depth: 0.16, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 4, curveSegments: 32 });
    const glass = new THREE.ShapeGeometry(new THREE.Shape(roundedRect(A, B, CR).getPoints(64)));
    return { skin, frame, glass };
  }, []);
  const mats = useMemo(() => ({
    paint: new THREE.MeshPhysicalMaterial({ color: '#eeede8', roughness: 0.38, metalness: 0.05, clearcoat: 0.5, clearcoatRoughness: 0.3 }),
    frame: new THREE.MeshPhysicalMaterial({ color: '#c9ccd1', roughness: 0.25, metalness: 0.9 }),
    glass: new THREE.MeshPhysicalMaterial({ color: '#0b1520', roughness: 0.03, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.02, reflectivity: 0.6 }),
    rivet: new THREE.MeshStandardMaterial({ color: '#d9dadc', roughness: 0.3, metalness: 0.85 }),
    seam: new THREE.MeshStandardMaterial({ color: '#8f9094', roughness: 0.6 }),
  }), [nor, rough]);
  const rivets = useMemo(() => {
    const out: [number, number][] = [];
    for (let y = -6; y <= 6; y += 0.22) for (const x of [-2.2, 2.2, -3.6, 3.6]) out.push([x, y]);
    for (let x = -6; x <= 6; x += 0.22) for (const y of [-1.7, 1.7, -3.1, 3.1]) if (Math.abs(x) > 1.0) out.push([x, y]);
    return out;
  }, []);
  return (
    <group>
      <mesh geometry={geo.skin} position={[0, 0, -0.1]} material={mats.paint} receiveShadow castShadow />
      {[-1.7, 1.7, -3.1, 3.1].map((y) => <mesh key={'h' + y} position={[0, y, 0.003]} material={mats.seam}><boxGeometry args={[24, 0.012, 0.006]} /></mesh>)}
      {[-2.2, 2.2, -3.6, 3.6].map((x) => <mesh key={'v' + x} position={[x, 0, 0.003]} material={mats.seam}><boxGeometry args={[0.012, 24, 0.006]} /></mesh>)}
      {rivets.map(([x, y], i) => (
        <mesh key={i} position={[x + 0.07, y, 0.004]} scale={[1, 1, 0.35]} material={mats.rivet}><sphereGeometry args={[0.018, 10, 6]} /></mesh>
      ))}
      <mesh geometry={geo.frame} position={[0, 0, -0.08]} material={mats.frame} castShadow />
      <mesh geometry={geo.glass} position={[0, 0, -0.03]} material={mats.glass} />
    </group>
  );
};

/** a jagged crack (dark groove with lifted bright edges) growing from (x0,y0); progress 0..1 */
export const Crack: React.FC<{ progress: number; from: [number, number]; dir: [number, number]; seed?: number; length?: number }> = ({
  progress, from, dir, seed = 4, length = 3.2,
}) => {
  const segs = useMemo(() => {
    const r = rng(seed);
    const pts: [number, number][] = [from];
    let [x, y] = from;
    const n = 26;
    for (let i = 0; i < n; i++) {
      const jitter = (r() - 0.5) * 1.3;
      const dx = dir[0] - dir[1] * jitter, dy = dir[1] + dir[0] * jitter;
      const l = Math.hypot(dx, dy);
      x += (dx / l) * (length / n); y += (dy / l) * (length / n);
      pts.push([x, y]);
    }
    return pts.slice(1).map((p, i) => ({ a: pts[i], b: p, k: (i + 1) / n }));
  }, [from, dir, seed, length]);
  if (progress <= 0) return null;
  return (
    <group position={[0, 0, 0.012]}>
      {segs.filter((s) => s.k <= progress + 1e-6).map((s, i) => {
        const mx = (s.a[0] + s.b[0]) / 2, my = (s.a[1] + s.b[1]) / 2;
        const len = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
        const ang = Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]);
        const w = 0.03 * (1 - s.k * 0.8) + 0.004;
        return (
          <group key={i} position={[mx, my, 0]} rotation={[0, 0, ang]}>
            <mesh><boxGeometry args={[len * 1.1, w, 0.03]} /><meshStandardMaterial color="#060606" roughness={1} /></mesh>
            <mesh position={[0, w * 0.75, 0.008]}><boxGeometry args={[len * 1.05, w * 0.35, 0.02]} /><meshStandardMaterial color="#e6e8ea" metalness={0.9} roughness={0.2} /></mesh>
          </group>
        );
      })}
    </group>
  );
};
