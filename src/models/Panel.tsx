import React, { useMemo } from 'react';
import * as THREE from 'three';
import { rng } from '../lib';

// Close-up of the fuselage skin with one almost-square window (half-size A x B).
export const A = 0.75;
export const B = 0.95;
const CR = 0.12; // the Comet's tight corner radius

export const roundedRect = (a: number, b: number, r: number) => {
  const s = new THREE.Path();
  s.moveTo(-a + r, -b);
  s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r);
  s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b);
  s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r);
  s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b);
  return s;
};

export const SkinPanel: React.FC<{ glow?: number }> = () => {
  const skin = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-12, -12); s.lineTo(12, -12); s.lineTo(12, 12); s.lineTo(-12, 12); s.closePath();
    s.holes.push(roundedRect(A + 0.18, B + 0.18, CR + 0.1) as any);
    return new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false, curveSegments: 24 });
  }, []);
  const frame = useMemo(() => {
    const s = new THREE.Shape();
    const o = roundedRect(A + 0.18, B + 0.18, CR + 0.1);
    s.curves = (o as any).curves; s.currentPoint = o.currentPoint;
    s.holes.push(roundedRect(A, B, CR) as any);
    return new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, curveSegments: 24 });
  }, []);
  const glass = useMemo(() => new THREE.ShapeGeometry(new THREE.Shape(roundedRect(A, B, CR).getPoints(64))), []);
  const rivets = useMemo(() => {
    const out: [number, number][] = [];
    for (let y = -6; y <= 6; y += 0.5) for (const x of [-2.2, -1.3, 1.3, 2.2, -3.4, 3.4]) out.push([x, y]);
    for (let x = -6; x <= 6; x += 0.5) for (const y of [-1.6, 1.6, -2.8, 2.8]) if (Math.abs(x) > 1.2) out.push([x, y]);
    return out;
  }, []);
  return (
    <group>
      <mesh geometry={skin} position={[0, 0, -0.12]} receiveShadow castShadow>
        <meshStandardMaterial color="#e9e6df" roughness={0.45} metalness={0.25} />
      </mesh>
      {/* panel seams */}
      {[-1.6, 1.6, -2.8, 2.8].map((y) => (
        <mesh key={'h' + y} position={[0, y, 0.005]}><boxGeometry args={[24, 0.025, 0.01]} /><meshStandardMaterial color="#a9a59c" /></mesh>
      ))}
      {[-2.2, 2.2, -3.4, 3.4].map((x) => (
        <mesh key={'v' + x} position={[x, 0, 0.005]}><boxGeometry args={[0.025, 24, 0.01]} /><meshStandardMaterial color="#a9a59c" /></mesh>
      ))}
      {rivets.map(([x, y], i) => (
        <mesh key={i} position={[x + 0.12, y, 0.01]} scale={[1, 1, 0.4]}>
          <sphereGeometry args={[0.035, 10, 8]} />
          <meshStandardMaterial color="#c9c5bc" roughness={0.3} metalness={0.6} />
        </mesh>
      ))}
      <mesh geometry={frame} position={[0, 0, -0.1]} castShadow>
        <meshStandardMaterial color="#d8d4cc" roughness={0.4} metalness={0.35} />
      </mesh>
      <mesh geometry={glass} position={[0, 0, -0.05]}>
        <meshStandardMaterial color="#4f86c0" emissive="#3b6fa8" emissiveIntensity={0.35} roughness={0.15} metalness={0.1} />
      </mesh>
      {/* a soft cloud seen through the glass + faint reflection */}
      <mesh position={[0.15, -0.45, -0.045]} scale={[0.5, 0.16, 1]}>
        <circleGeometry args={[1, 24]} />
        <meshBasicMaterial color="#e8f2fb" transparent opacity={0.8} />
      </mesh>
      <mesh position={[-0.3, 0.35, -0.04]} rotation={[0, 0, 0.6]}>
        <planeGeometry args={[0.1, 1.2]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.12} />
      </mesh>
    </group>
  );
};

/** a jagged crack growing from (x0,y0); progress 0..1 */
export const Crack: React.FC<{ progress: number; from: [number, number]; dir: [number, number]; seed?: number; length?: number }> = ({
  progress, from, dir, seed = 4, length = 3.2,
}) => {
  const segs = useMemo(() => {
    const r = rng(seed);
    const pts: [number, number][] = [from];
    let [x, y] = from;
    const n = 16;
    for (let i = 0; i < n; i++) {
      const jitter = (r() - 0.5) * 0.9;
      const dx = dir[0] - dir[1] * jitter, dy = dir[1] + dir[0] * jitter;
      const l = Math.hypot(dx, dy);
      x += (dx / l) * (length / n); y += (dy / l) * (length / n);
      pts.push([x, y]);
    }
    // a couple of side branches
    return pts.slice(1).map((p, i) => ({ a: pts[i], b: p, k: (i + 1) / n }));
  }, [from, dir, seed, length]);
  if (progress <= 0) return null;
  return (
    <group position={[0, 0, 0.02]}>
      {segs.filter((s) => s.k <= progress + 1e-6).map((s, i) => {
        const mx = (s.a[0] + s.b[0]) / 2, my = (s.a[1] + s.b[1]) / 2;
        const len = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
        const ang = Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]);
        const w = 0.045 * (1 - s.k * 0.75);
        return (
          <mesh key={i} position={[mx, my, 0]} rotation={[0, 0, ang]}>
            <boxGeometry args={[len * 1.08, w, 0.06]} />
            <meshStandardMaterial color="#121212" roughness={1} />
          </mesh>
        );
      })}
    </group>
  );
};
