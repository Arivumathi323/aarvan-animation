import React, { useMemo } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Cam } from '../models/Env';
import { CometReal, CUT_X, Shrapnel } from '../models/CometReal';
import { A, B, Crack, SkinPanel } from '../models/Panel';
import { CloudLayer, Explosion, FilmLook, HDRI, Ocean } from '../engine/World';
import { add3, clamp, cue, easeOut, Line, lerp, lerp3, ramp, rng, shake } from '../lib';

import type { SceneProps } from './types';
const dist = (a: number[], b: number[] = [0, 0, 0]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

const Sun: React.FC<{ pos: [number, number, number]; color?: string; intensity?: number; size?: number }> = ({ pos, color = '#fff1dc', intensity = 3, size = 10 }) => (
  <directionalLight position={pos} color={color} intensity={intensity} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0003}
    shadow-camera-left={-size} shadow-camera-right={size} shadow-camera-top={size} shadow-camera-bottom={-size} />
);

// ---------- 1. The jet tears apart high above the sea ----------
const SkyBreakup: React.FC<SceneProps & { calm?: boolean }> = ({ t, dur, line, start, calm }) => {
  const at = calm ? 1e9 : cue(line, start, 'tore');
  const s = ramp(t, at, at + 2.6, easeOut);
  const p = ramp(t, 0, dur);
  const base = lerp3([14, 5.2, 13.5], [9.6, 3.0, 9.4], p);
  const cam = add3(base, shake(t, at, 0.35, 2));
  const flash = t > at ? Math.exp(-(t - at) * 3.5) : 0;
  return (
    <>
      <Cam pos={cam} look={[-0.4, -0.5 - s * 1.3, 0]} fov={46} />
      <HDRI file="ph/kloofendal_48d_partly_cloudy_puresky_4k.hdr" rotY={2.2} env={1.0} />
      <fog attach="fog" args={['#c3d6e6', 120, 900]} />
      <Sun pos={[18, 22, 6]} intensity={3.2} />
      <Ocean y={-70} t={t} />
      <CloudLayer offset={t * 34} y={[-40, -12]} z={[-200, 60]} opacity={0.9} />
      <CloudLayer offset={t * 34} y={[-6, 3]} z={[-90, -40]} count={8} opacity={0.3} seed={11} />
      <group position={[0, Math.sin(t * 1.1) * 0.06, 0]} rotation={[0.05, 0, 0.03]}>
        <CometReal split={s} />
        <Shrapnel t={t - at} />
        <Explosion t={t - at} at={[CUT_X, 0, 0]} scale={0.9} />
        <pointLight position={[CUT_X, 0.2, 0.8]} intensity={flash * 120} color="#ffb060" distance={14} />
      </group>
      <FilmLook focus={dist(base)} range={9} bokeh={2.5} />
    </>
  );
};

// ---------- 2. A second Comet breaks apart at dusk ----------
const SecondComet: React.FC<SceneProps> = ({ t, dur, line, start }) => {
  const at = cue(line, start, 'broke');
  const s = ramp(t, at, at + 2.6, easeOut);
  const p = ramp(t, 0, dur);
  const ang = lerp(0.5, 0.92, p);
  const r = lerp(18, 13, p);
  const base: [number, number, number] = [Math.cos(ang) * r, lerp(-4.2, -2.8, p), Math.sin(ang) * r];
  const cam = add3(base, shake(t, at, 0.32, 2));
  const flash = t > at ? Math.exp(-(t - at) * 3.5) : 0;
  return (
    <>
      <Cam pos={cam} look={[-0.6, 0.4 - s * 1.1, 0]} fov={46} />
      <HDRI file="ph/qwantani_dusk_2_puresky_4k.hdr" rotY={0.4} env={0.8} bg={0.5} />
      <Sun pos={[-20, 5, -8]} color="#ffb47a" intensity={2.2} />
      <directionalLight position={[10, -6, 14]} intensity={0.5} color="#9ab0ff" />
      <CloudLayer offset={t * 32} y={[-30, -10]} z={[-180, 40]} color="#f3c3a8" opacity={0.7} seed={13} />
      <group rotation={[0, 0, 0.06]}>
        <CometReal split={s} />
        <Shrapnel t={t - at} seed={8} />
        <Explosion t={t - at} at={[CUT_X, 0, 0]} scale={0.9} seed={9} />
        <pointLight position={[CUT_X, 0, 1]} intensity={flash * 140} color="#ff9a4a" distance={14} />
      </group>
      <FilmLook focus={dist(base)} range={9} bokeh={2.5} bloom={0.9} contrast={0.22} sat={0.18} />
    </>
  );
};

// ---------- 3. A whole Comet sealed in a water tank, pumped again and again ----------
const Gauge: React.FC<{ angle: number; pos: [number, number, number] }> = ({ angle, pos }) => (
  <group position={pos}>
    <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.3, 0.3, 0.06, 40]} /><meshStandardMaterial color="#cfd2d6" metalness={0.95} roughness={0.2} /></mesh>
    <mesh position={[0, 0, 0.032]}><circleGeometry args={[0.26, 40]} /><meshStandardMaterial color="#f1ede2" roughness={0.6} /></mesh>
    <group position={[0, 0, 0.04]} rotation={[0, 0, angle]}>
      <mesh position={[0, 0.1, 0]}><boxGeometry args={[0.018, 0.2, 0.006]} /><meshStandardMaterial color="#b3261e" /></mesh>
    </group>
  </group>
);

const WaterTank: React.FC<SceneProps> = ({ t, dur, line, start }) => {
  const pumpAt = cue(line, start, 'pumped');
  const fill = ramp(t, 0.2, pumpAt, easeOut);
  const tp = Math.max(0, t - pumpAt);
  const phase = Math.PI * 2 * (0.7 * tp + 0.16 * tp * tp);
  const on = tp > 0 ? 1 : 0;
  const pulse = on * Math.max(0, Math.sin(phase));
  const p = ramp(t, 0, dur);
  const base = lerp3([11.5, 4.6, 12.5], [7.2, 2.6, 8.2], p);
  const H = 2.4;
  const mats = useMemo(() => ({
    glass: new THREE.MeshPhysicalMaterial({ color: '#e8f4fb', roughness: 0.03, metalness: 0, transmission: 0.92, thickness: 0.2, ior: 1.5, transparent: true, opacity: 1 }),
    water: new THREE.MeshPhysicalMaterial({ color: '#5aa7d6', roughness: 0.05, transmission: 0.75, thickness: 2.5, ior: 1.33, attenuationColor: new THREE.Color('#2b7fb3'), attenuationDistance: 3, transparent: true }),
    steel: new THREE.MeshStandardMaterial({ color: '#e2b23b', metalness: 0.5, roughness: 0.45 }),
    chrome: new THREE.MeshStandardMaterial({ color: '#d9dde2', metalness: 1, roughness: 0.15 }),
    pump: new THREE.MeshStandardMaterial({ color: '#3f6a4e', metalness: 0.4, roughness: 0.5 }),
  }), []);
  return (
    <>
      <Cam pos={base} look={[-0.5, 0.0, 0]} fov={44} />
      <HDRI file="ph/hangar_interior_2k.hdr" rotY={1.2} env={1.1} ground={{ height: 3.2, radius: 60 }} />
      <Sun pos={[6, 14, 9]} color="#ffe9cc" intensity={1.6} size={12} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.55, 0]} receiveShadow>
        <planeGeometry args={[60, 60]} /><shadowMaterial opacity={0.45} />
      </mesh>
      <group position={[0, 0.15, 0]}>
        <CometReal breathe={1 + 0.04 * pulse} wingFlex={0.05 * Math.sin(phase) * on} />
      </group>
      {/* tank */}
      <mesh position={[-0.6, 0.1, 0]} material={mats.glass}><boxGeometry args={[12.6, 3.3, 3.0]} /></mesh>
      <mesh position={[-0.6, -1.5 + (H * fill) / 2, 0]} scale={[1, Math.max(0.001, fill), 1]} material={mats.water}>
        <boxGeometry args={[12.4, H, 2.8]} />
      </mesh>
      {[-6.9, -3.5, 0, 3.0, 5.7].map((x) => [-1.52, 1.52].map((z) => (
        <mesh key={`${x}${z}`} position={[x, 0.1, z]} material={mats.steel} castShadow><boxGeometry args={[0.14, 3.45, 0.14]} /></mesh>
      )))}
      {[-1.52, 1.52].map((z) => [1.78, -1.55].map((y) => (
        <mesh key={`r${z}${y}`} position={[-0.6, y, z]} material={mats.steel}><boxGeometry args={[12.8, 0.12, 0.12]} /></mesh>
      )))}
      {/* hydraulic jacks under each wing */}
      {[-1, 1].map((sd) => (
        <group key={sd} position={[-2.2, -0.75 + 0.1 * Math.sin(phase) * on, sd * 4.2]}>
          <mesh material={mats.chrome} castShadow><cylinderGeometry args={[0.09, 0.09, 1.3, 20]} /></mesh>
          <mesh position={[0, -0.7, 0]} material={mats.steel} castShadow><boxGeometry args={[0.7, 0.3, 0.7]} /></mesh>
        </group>
      ))}
      {/* pump with gauge */}
      <group position={[7.6, -0.75, 1.6]}>
        <mesh material={mats.pump} castShadow><boxGeometry args={[1.3, 1.6, 1.0]} /></mesh>
        <mesh position={[-0.95, 0.4, -0.3]} rotation={[0, 0, Math.PI / 2]} material={mats.chrome}><cylinderGeometry args={[0.1, 0.1, 0.9, 16]} /></mesh>
        <Gauge pos={[0, 0.25, 0.52]} angle={0.9 - 1.8 * pulse} />
      </group>
      <FilmLook focus={dist(base)} range={10} bokeh={2} bloom={0.5} />
    </>
  );
};

// ---------- 4. The metal splits at the corner of a window ----------
const CrackCorner: React.FC<SceneProps> = ({ t, dur, line, start }) => {
  const at = cue(line, start, 'split');
  const crack = ramp(t, at, at + 0.9, easeOut);
  const p = ramp(t, 0, dur);
  const base = lerp3([-0.8, -0.6, 5.4], [1.2, 1.3, 2.3], p);
  const cam = add3(base, shake(t, at, 0.05, 4));
  const look = lerp3([0, 0, 0], [A * 0.95, B * 0.95, 0], p);
  return (
    <>
      <Cam pos={cam} look={look} fov={38} />
      <HDRI file="ph/kloofendal_48d_partly_cloudy_puresky_4k.hdr" rotY={0.6} env={1.1} blur={0.5} />
      <Sun pos={[-5, 7, 9]} intensity={2.4} />
      <SkinPanel />
      <Crack progress={crack} from={[A - 0.04, B - 0.04]} dir={[0.7, 0.75]} />
      <Crack progress={ramp(t, at + 0.25, at + 1.2)} from={[A - 0.04, B - 0.04]} dir={[1, -0.15]} seed={9} length={1.6} />
      <FilmLook focus={dist(base, look)} range={1.2} bokeh={4} />
    </>
  );
};

// ---------- 5. Stress flows around the window and piles up in the corners ----------
const StressCorners: React.FC<SceneProps> = ({ t, dur, line, start }) => {
  const gave = cue(line, start, 'gave');
  const p = ramp(t, 0, dur);
  const base = lerp3([0, -0.2, 7.2], [0.4, 0.35, 4.6], p);
  const ph = Math.PI * 2 * (0.55 * t + 0.05 * t * t);
  const pulse = 0.5 + 0.5 * Math.sin(ph);
  const build = ramp(t, 0.5, gave);
  const lines = useMemo(() => {
    const r = rng(31);
    return Array.from({ length: 17 }, (_, i) => ({ y0: -3.0 + (i / 16) * 6.0, o: r() }));
  }, []);
  const flowY = (x: number, y0: number) => {
    const reach = B + 0.26;
    if (Math.abs(y0) >= reach) return y0;
    const bump = Math.exp(-Math.pow(x / (A + 0.35), 6));
    return y0 + (y0 >= 0 ? 1 : -1) * (reach - Math.abs(y0)) * bump;
  };
  const corners: [number, number][] = [[A, B], [-A, B], [A, -B], [-A, -B]];
  const heat = clamp(build * (0.6 + 0.4 * pulse));
  const cold = new THREE.Color('#3fd0ff'), hotC = new THREE.Color('#ff3b1f');
  return (
    <>
      <Cam pos={base} look={[0.1, 0.1, 0]} fov={38} />
      <HDRI file="ph/kloofendal_48d_partly_cloudy_puresky_4k.hdr" rotY={0.6} env={0.8} blur={0.5} bg={0.7} />
      <Sun pos={[-5, 7, 9]} intensity={1.6} />
      <SkinPanel />
      {lines.map((ln, i) =>
        Array.from({ length: 22 }, (_, k) => {
          const x = ((((k / 22 + ln.o + t * 0.22) % 1) + 1) % 1) * 7.4 - 3.7;
          const y = flowY(x, ln.y0);
          const ang = Math.atan2(flowY(x + 0.02, ln.y0) - y, 0.02);
          const dc = Math.min(...corners.map(([cx, cy]) => Math.hypot(Math.abs(x) - cx, Math.abs(y) - cy)));
          const hot = clamp(clamp(1 - dc / 0.9) * (0.3 + heat) * 1.3);
          const col = cold.clone().lerp(hotC, hot).multiplyScalar(2.2 + hot * 2);
          return (
            <mesh key={`${i}-${k}`} position={[x, y, 0.06]} rotation={[0, 0, ang]} scale={[1 + hot * 0.6, 1 + hot, 1]}>
              <boxGeometry args={[0.17, 0.016, 0.01]} />
              <meshBasicMaterial color={col} toneMapped={false} />
            </mesh>
          );
        }),
      )}
      {corners.map(([cx, cy], i) => (
        <group key={i} position={[cx * 0.97, cy * 0.97, 0.08]}>
          <mesh scale={0.05 + 0.1 * heat}>
            <sphereGeometry args={[1, 20, 14]} />
            <meshBasicMaterial color={new THREE.Color('#ff4a26').multiplyScalar(2 + 3 * heat)} transparent opacity={0.35 + 0.5 * heat} depthWrite={false} toneMapped={false} />
          </mesh>
          <pointLight intensity={heat * 3} color="#ff5a2a" distance={1.4} />
        </group>
      ))}
      <Crack progress={ramp(t, gave, gave + 0.8, easeOut)} from={[A - 0.04, B - 0.04]} dir={[0.7, 0.75]} />
      <FilmLook focus={dist(base)} range={2.5} bokeh={3} bloom={1.1} />
    </>
  );
};

// ---------- 6. Today: every window is round ----------
const RoundWindow: React.FC<SceneProps> = ({ t, dur }) => {
  const p = ramp(t, 0, dur);
  const geo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-9, -6); s.lineTo(9, -6); s.lineTo(9, 6); s.lineTo(-9, 6); s.closePath();
    for (const x of [0, 2.4, -2.4, 4.8, -4.8]) {
      const h = new THREE.Path();
      h.absellipse(x, 0.25, 0.5, 0.72, 0, Math.PI * 2, false, 0);
      s.holes.push(h);
    }
    return {
      wall: new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 6, curveSegments: 64 }),
      seat: new RoundedBoxGeometry(1.3, 2.3, 0.55, 6, 0.18),
      head: new RoundedBoxGeometry(1.0, 0.45, 0.5, 6, 0.15),
    };
  }, []);
  const base = lerp3([-1.8, -0.15, 4.4], [0, 0.22, 1.55], p);
  const look = lerp3([0.2, 0.15, 0], [0, 0.25, -1], p);
  return (
    <>
      <Cam pos={base} look={look} fov={42} />
      <HDRI file="ph/belfast_sunset_puresky_2k.hdr" rotY={3.4} env={0.35} bg={0.28} />
      <pointLight position={[0, 2.6, 2.5]} intensity={6} color="#ffe2c2" distance={10} castShadow />
      <directionalLight position={[0, 0.6, -10]} intensity={1.6} color="#ffb57a" />
      <mesh geometry={geo.wall} position={[0, 0, -0.3]} receiveShadow>
        <meshPhysicalMaterial color="#ece6da" roughness={0.55} clearcoat={0.3} />
      </mesh>
      {[0, 2.4, -2.4, 4.8, -4.8].map((x) => (
        <group key={x} position={[x, 0.25, 0.03]}>
          <mesh scale={[0.5 / 0.6, 0.72 / 0.6, 1]}><torusGeometry args={[0.6, 0.07, 24, 96]} /><meshPhysicalMaterial color="#ddd6c8" roughness={0.4} clearcoat={0.5} /></mesh>
          <mesh position={[0, 0.58, -0.08]}><boxGeometry args={[0.95, 0.32, 0.02]} /><meshStandardMaterial color="#e9e3d6" roughness={0.6} /></mesh>
        </group>
      ))}
      <group position={[-1.85, -1.45, 1.15]} rotation={[0, 0.15, 0]}>
        <mesh geometry={geo.seat} castShadow><meshStandardMaterial color="#1f3a63" roughness={0.95} /></mesh>
        <mesh geometry={geo.head} position={[0, 1.3, 0.02]}><meshStandardMaterial color="#f0ece4" roughness={0.9} /></mesh>
      </group>
      <FilmLook focus={dist(base, [0, 0.25, -0.2])} range={1.6} bokeh={4} bloom={0.45} contrast={0.16} />
    </>
  );
};

// owl hook: the same jet cruising calmly (no break), seen from further back
const OwlHookSky: React.FC<SceneProps> = (p) => <SkyBreakup {...p} t={p.t - 4} dur={p.dur + 8} calm />;

// scenes for stories/round-windows.json
export const roundWindowsScenes: Record<string, React.FC<SceneProps>> = {
  owlHook: OwlHookSky,
  skyBreakup: SkyBreakup,
  secondComet: SecondComet,
  waterTank: WaterTank,
  crackCorner: CrackCorner,
  stressCorners: StressCorners,
  roundWindow: RoundWindow,
};
