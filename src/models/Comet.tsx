import React, { useMemo } from 'react';
import * as THREE from 'three';
import { rng } from '../lib';

// A clay-style de Havilland Comet-like early jet airliner, built from primitives.
// Fuselage axis = +x (nose at +x). `split` 0..1 tears it in two behind the wing.

const WHITE = '#f4f1ea';
const SILVER = '#b9bec4';
const NAVY = '#1d3557';
const GLASS = '#0e1a2b';

const wingGeo = (pts: [number, number][], depth = 0.1) => {
  const s = new THREE.Shape();
  pts.forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z)));
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 });
};
const finGeo = (pts: [number, number][], depth = 0.08) => {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 });
};

const R = 0.5;
export const CUT_X = -1.3;

const Tube: React.FC<{ x0: number; x1: number; color: string; r?: number }> = ({ x0, x1, color, r = R }) => (
  <mesh position={[(x0 + x1) / 2, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
    <cylinderGeometry args={[r, r, x1 - x0, 40, 1, true]} />
    <meshStandardMaterial color={color} roughness={0.55} metalness={0.05} side={THREE.DoubleSide} />
  </mesh>
);

const Windows: React.FC<{ x0: number; x1: number; square?: boolean }> = ({ x0, x1 }) => {
  const xs: number[] = [];
  for (let x = x0; x <= x1; x += 0.42) xs.push(x);
  return (
    <>
      {xs.map((x) =>
        [1, -1].map((side) => (
          <mesh key={`${x}-${side}`} position={[x, 0.14, side * (R - 0.005)]}>
            <boxGeometry args={[0.2, 0.2, 0.04]} />
            <meshStandardMaterial color={GLASS} roughness={0.15} metalness={0.4} />
          </mesh>
        )),
      )}
    </>
  );
};

const Stripe: React.FC<{ x0: number; x1: number }> = ({ x0, x1 }) => (
  <mesh position={[(x0 + x1) / 2, -0.06, 0]} rotation={[0, 0, Math.PI / 2]}>
    <cylinderGeometry args={[R + 0.006, R + 0.006, x1 - x0, 40, 1, true, Math.PI * 0.5 - 0.35, 0.18]} />
    <meshStandardMaterial color={NAVY} roughness={0.5} side={THREE.DoubleSide} />
  </mesh>
);
const Stripe2: React.FC<{ x0: number; x1: number }> = ({ x0, x1 }) => (
  <mesh position={[(x0 + x1) / 2, -0.06, 0]} rotation={[0, 0, Math.PI / 2]}>
    <cylinderGeometry args={[R + 0.006, R + 0.006, x1 - x0, 40, 1, true, Math.PI * 1.5 + 0.17, 0.18]} />
    <meshStandardMaterial color={NAVY} roughness={0.5} side={THREE.DoubleSide} />
  </mesh>
);

/** jagged torn edge ring at the cut */
const TornEdge: React.FC<{ x: number; dir: 1 | -1 }> = ({ x, dir }) => {
  const teeth = useMemo(() => {
    const r = rng(dir === 1 ? 7 : 11);
    return Array.from({ length: 22 }, (_, i) => ({ a: (i / 22) * Math.PI * 2, l: 0.08 + r() * 0.22 }));
  }, [dir]);
  return (
    <group position={[x, 0, 0]}>
      {teeth.map((t, i) => (
        <mesh key={i} position={[dir * t.l * 0.5, Math.cos(t.a) * R, Math.sin(t.a) * R]}
          rotation={[t.a, 0, Math.PI / 2]}>
          <coneGeometry args={[0.09, t.l, 3]} />
          <meshStandardMaterial color={SILVER} roughness={0.6} side={THREE.DoubleSide} />
        </mesh>
      ))}
      <mesh rotation={[0, Math.PI / 2, 0]}>
        <circleGeometry args={[R * 0.97, 32]} />
        <meshStandardMaterial color="#20232a" roughness={1} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
};

export const Comet: React.FC<{
  split?: number; // 0 intact .. 1 fully separated
  wingFlex?: number; // radians, wings bend up/down
  breathe?: number; // fuselage radius scale (pressure test)
  showWings?: boolean;
}> = ({ split = 0, wingFlex = 0, breathe = 1, showWings = true }) => {
  const wingR = useMemo(() => wingGeo([[1.1, 0.35], [-0.9, 0.35], [-2.5, 4.6], [-1.7, 4.6]]), []);
  const wingL = useMemo(() => wingGeo([[1.1, -0.35], [-1.7, -4.6], [-2.5, -4.6], [-0.9, -0.35]]), []);
  const fin = useMemo(() => finGeo([[-3.9, 0.3], [-5.0, 0.3], [-5.55, 1.85], [-5.1, 1.85]]), []);
  const stabR = useMemo(() => wingGeo([[-4.5, 0.2], [-5.25, 0.2], [-5.75, 1.75], [-5.35, 1.75]], 0.06), []);
  const stabL = useMemo(() => wingGeo([[-4.5, -0.2], [-5.35, -1.75], [-5.75, -1.75], [-5.25, -0.2]], 0.06), []);

  const torn = split > 0.001;
  const s = split;
  // front section pitches nose-down and moves on; rear pitches up, drops and spins
  const front = { pos: [s * 1.6, -s * 1.2, s * 0.3] as const, rot: [s * 0.25, 0, -s * 0.55] as const };
  const rear = { pos: [-s * 2.4, -s * 2.2, -s * 0.5] as const, rot: [-s * 0.6, s * 0.3, s * 1.1] as const };

  const frontParts = (
    <group scale={[1, breathe, breathe]}>
      <Tube x0={CUT_X} x1={3.6} color={WHITE} />
      <Stripe x0={CUT_X} x1={3.6} />
      <Stripe2 x0={CUT_X} x1={3.6} />
      <Windows x0={CUT_X + 0.3} x1={3.1} />
      {/* nose */}
      <mesh position={[3.6, 0, 0]} scale={[1.5, 1, 1]} castShadow>
        <sphereGeometry args={[R, 40, 24, 0, Math.PI * 2, 0, Math.PI]} />
        <meshStandardMaterial color={WHITE} roughness={0.5} />
      </mesh>
      <mesh position={[3.6, 0, 0]} scale={[1.5, 1, 1]} rotation={[0, 0, -Math.PI / 2]}>
        <sphereGeometry args={[R * 1.001, 40, 24, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color={WHITE} roughness={0.5} />
      </mesh>
      {/* cockpit glass */}
      <mesh position={[4.05, 0.22, 0]} rotation={[0, 0, -0.5]}>
        <boxGeometry args={[0.32, 0.12, 0.62]} />
        <meshStandardMaterial color={GLASS} roughness={0.1} metalness={0.5} />
      </mesh>
      {torn && <TornEdge x={CUT_X} dir={-1} />}
    </group>
  );

  const rearParts = (
    <group scale={[1, breathe, breathe]}>
      <Tube x0={-4.2} x1={CUT_X} color={WHITE} />
      <Stripe x0={-4.2} x1={CUT_X} />
      <Stripe2 x0={-4.2} x1={CUT_X} />
      <Windows x0={-3.8} x1={CUT_X - 0.25} />
      {/* tail cone */}
      <mesh position={[-4.95, 0.12, 0]} rotation={[0, 0, Math.PI / 2 + 0.16]} castShadow>
        <cylinderGeometry args={[R, 0.14, 1.5, 40]} />
        <meshStandardMaterial color={WHITE} roughness={0.55} />
      </mesh>
      <mesh geometry={fin} position={[0, 0, -0.04]} castShadow>
        <meshStandardMaterial color={WHITE} roughness={0.5} />
      </mesh>
      <mesh geometry={stabR} position={[0, 0.05, 0]} castShadow><meshStandardMaterial color={WHITE} roughness={0.5} /></mesh>
      <mesh geometry={stabL} position={[0, 0.05, 0]} castShadow><meshStandardMaterial color={WHITE} roughness={0.5} /></mesh>
      {torn && <TornEdge x={CUT_X} dir={1} />}
    </group>
  );

  return (
    <group>
      <group position={front.pos as any} rotation={front.rot as any}>
        <group position={[CUT_X, 0, 0]}>
          <group position={[-CUT_X, 0, 0]}>{frontParts}</group>
        </group>
        {showWings && (
          <group position={[0, -0.32, 0]}>
            <group rotation={[-wingFlex, 0, 0]}>
              <mesh geometry={wingR} castShadow receiveShadow><meshStandardMaterial color={WHITE} roughness={0.5} /></mesh>
            </group>
            <group rotation={[wingFlex, 0, 0]}>
              <mesh geometry={wingL} castShadow receiveShadow><meshStandardMaterial color={WHITE} roughness={0.5} /></mesh>
            </group>
            {/* buried engine intakes at the wing roots */}
            {[0.62, 1.15, -0.62, -1.15].map((z) => (
              <mesh key={z} position={[0.95, 0.06, z]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.13, 0.13, 0.25, 20]} />
                <meshStandardMaterial color="#2a2d33" roughness={0.8} />
              </mesh>
            ))}
          </group>
        )}
      </group>
      <group position={rear.pos as any} rotation={rear.rot as any}>{rearParts}</group>
    </group>
  );
};

/** metal fragments thrown from the cut point; t = seconds since the break */
export const Debris: React.FC<{ t: number; count?: number; seed?: number }> = ({ t, count = 40, seed = 3 }) => {
  const parts = useMemo(() => {
    const r = rng(seed);
    return Array.from({ length: count }, () => ({
      v: [(r() - 0.5) * 6, (r() - 0.3) * 5, (r() - 0.5) * 6],
      w: [r() * 8, r() * 8, r() * 8],
      s: 0.05 + r() * 0.16,
      c: r() > 0.5 ? WHITE : SILVER,
    }));
  }, [count, seed]);
  if (t <= 0) return null;
  return (
    <group position={[CUT_X, 0, 0]}>
      {parts.map((p, i) => (
        <mesh key={i}
          position={[p.v[0] * t, p.v[1] * t - 2.5 * t * t, p.v[2] * t]}
          rotation={[p.w[0] * t, p.w[1] * t, p.w[2] * t]}>
          <boxGeometry args={[p.s, p.s * 0.15, p.s * 0.7]} />
          <meshStandardMaterial color={p.c} roughness={0.5} metalness={0.3} />
        </mesh>
      ))}
    </group>
  );
};

/** decompression burst: white vapour puffs expanding from the cut */
export const Burst: React.FC<{ t: number }> = ({ t }) => {
  const puffs = useMemo(() => {
    const r = rng(21);
    return Array.from({ length: 18 }, () => ({ d: [(r() - 0.5), (r() - 0.5) * 0.8, (r() - 0.5)], s: 0.3 + r() * 0.6 }));
  }, []);
  if (t <= 0 || t > 3) return null;
  const k = Math.min(1, t / 0.6);
  return (
    <group position={[CUT_X, 0, 0]}>
      {puffs.map((p, i) => (
        <mesh key={i} position={[p.d[0] * 3 * k, p.d[1] * 3 * k, p.d[2] * 3 * k]} scale={p.s * (0.12 + 0.7 * k)}>
          <sphereGeometry args={[1, 16, 12]} />
          <meshStandardMaterial color="#ffffff" transparent opacity={Math.max(0, 0.4 * (1 - t / 2.2))} roughness={1} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
};
