import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Cam, Clouds, Sea, Sky, SunLight } from './models/Env';
import { Burst, Comet, CUT_X, Debris } from './models/Comet';
import { A, B, Crack, roundedRect, SkinPanel } from './models/Panel';
import { add3, clamp, cue, easeOut, Line, lerp, lerp3, ramp, rng, shake } from './lib';

export type SceneProps = { t: number; dur: number; line: Line; start: number };

// ---------- 1. The jet tears apart high above the sea ----------
const SkyBreakup: React.FC<SceneProps> = ({ t, dur, line, start }) => {
  const at = cue(line, start, 'tore');
  const s = ramp(t, at, at + 2.4, easeOut);
  const p = ramp(t, 0, dur);
  const cam = add3(lerp3([15, 6.5, 14], [10.5, 3.6, 10], p), shake(t, at, 0.3));
  const flash = t > at ? Math.exp(-(t - at) * 4) : 0;
  return (
    <>
      <Cam pos={cam} look={[-0.3, -0.6 - s * 1.2, 0]} fov={48} />
      <Sky top="#3d7cc9" mid="#a9d4f5" bottom="#7fb3d9" />
      <fog attach="fog" args={['#b7daf3', 40, 260]} />
      <SunLight pos={[12, 20, 10]} />
      <Sea y={-45} offset={t * 40} />
      <Clouds offset={t * 38} y={[-30, -4]} />
      <group position={[0, Math.sin(t * 1.3) * 0.08, 0]} rotation={[0.04, 0, 0.02]}>
        <Comet split={s} />
        <Debris t={t - at} />
        <Burst t={t - at} />
        <pointLight position={[CUT_X, 0, 0]} intensity={flash * 60} color="#ffd9a0" distance={12} />
      </group>
    </>
  );
};

// ---------- 2. A second Comet breaks apart (dusk) ----------
const SecondComet: React.FC<SceneProps> = ({ t, dur, line, start }) => {
  const at = cue(line, start, 'broke');
  const s = ramp(t, at, at + 2.4, easeOut);
  const p = ramp(t, 0, dur);
  // low front-quarter hero angle, slow orbit + push in
  const ang = lerp(0.55, 0.95, p);
  const r = lerp(19, 14, p);
  const cam = add3([Math.cos(ang) * r, lerp(-4.5, -3, p), Math.sin(ang) * r], shake(t, at, 0.28));
  const flash = t > at ? Math.exp(-(t - at) * 4) : 0;
  return (
    <>
      <Cam pos={cam} look={[-0.5, 0.3 - s * 1.0, 0]} fov={48} />
      <Sky top="#2b2d5c" mid="#f08a5d" bottom="#7c4a6e" />
      <fog attach="fog" args={['#c77b6b', 40, 240]} />
      <SunLight color="#ffb27a" intensity={2.4} pos={[-14, 6, -6]} sky="#ffd9bd" ground="#8a6a86" amb={1.3} />
      <directionalLight position={[10, -5, 12]} intensity={1.4} color="#ffc4a8" />
      <Clouds offset={t * 36} y={[-28, -6]} color="#f6c7b3" seed={13} />
      <group rotation={[0, 0, 0.05]}>
        <Comet split={s} />
        <Debris t={t - at} seed={8} />
        <Burst t={t - at} />
        <pointLight position={[CUT_X, 0, 0]} intensity={flash * 60} color="#ffd9a0" distance={12} />
      </group>
    </>
  );
};

// ---------- 3. A whole Comet sealed in a water tank, pumped again and again ----------
const Gauge: React.FC<{ angle: number; pos: [number, number, number] }> = ({ angle, pos }) => (
  <group position={pos}>
    <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.42, 0.42, 0.08, 32]} /><meshStandardMaterial color="#2b2b2b" metalness={0.6} roughness={0.4} /></mesh>
    <mesh position={[0, 0, 0.045]}><circleGeometry args={[0.36, 32]} /><meshStandardMaterial color="#f3efe4" /></mesh>
    <mesh position={[0.2, 0.2, 0.05]} rotation={[0, 0, -0.78]}><planeGeometry args={[0.2, 0.06]} /><meshBasicMaterial color="#d94a3a" /></mesh>
    <group position={[0, 0, 0.06]} rotation={[0, 0, angle]}>
      <mesh position={[0, 0.13, 0]}><boxGeometry args={[0.03, 0.28, 0.01]} /><meshStandardMaterial color="#c0392b" /></mesh>
    </group>
  </group>
);

const WaterTank: React.FC<SceneProps> = ({ t, dur, line, start }) => {
  const pumpAt = cue(line, start, 'pumped');
  const fill = ramp(t, 0.2, pumpAt, easeOut);
  const tp = Math.max(0, t - pumpAt);
  const phase = Math.PI * 2 * (0.7 * tp + 0.16 * tp * tp); // cycles speed up: "again and again"
  const pulse = tp > 0 ? Math.max(0, Math.sin(phase)) : 0;
  const p = ramp(t, 0, dur);
  const cam = lerp3([10.5, 5.2, 12.5], [6.4, 2.6, 8.2], p);
  const H = 2.6;
  const lamps = [-6, 0, 6];
  return (
    <>
      <Cam pos={cam} look={[0, 0.2, 0]} fov={46} />
      <color attach="background" args={['#1c1f24']} />
      <fog attach="fog" args={['#1c1f24', 18, 60]} />
      <hemisphereLight args={['#ffe9c7', '#2a2622', 0.7]} />
      <directionalLight position={[6, 14, 8]} intensity={1.8} color="#ffe2b8" castShadow shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-14} shadow-camera-right={14} shadow-camera-top={14} shadow-camera-bottom={-14} />
      {lamps.map((x) => (
        <group key={x} position={[x, 7, 0]}>
          <mesh><cylinderGeometry args={[0.5, 0.8, 0.5, 20]} /><meshStandardMaterial color="#2d3033" /></mesh>
          <mesh position={[0, -0.26, 0]}><circleGeometry args={[0.7, 20]} /><meshBasicMaterial color="#fff2d6" side={THREE.DoubleSide} /></mesh>
          <pointLight position={[0, -0.6, 0]} intensity={30} distance={16} color="#ffe6bd" />
        </group>
      ))}
      {/* hangar floor + back wall + roof trusses */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.6, 0]} receiveShadow>
        <planeGeometry args={[80, 80]} /><meshStandardMaterial color="#6f6a63" roughness={0.9} />
      </mesh>
      <mesh position={[0, 6, -12]}><planeGeometry args={[80, 20]} /><meshStandardMaterial color="#3a3d42" roughness={1} /></mesh>
      {[-12, -6, 0, 6, 12].map((x) => (
        <mesh key={x} position={[x, 8.5, -2]}><boxGeometry args={[0.3, 0.3, 26]} /><meshStandardMaterial color="#4a4e55" /></mesh>
      ))}
      {/* the plane: fuselage in the tank, wings sticking out to hydraulic jacks */}
      <group position={[0, 0.2, 0]}>
        <Comet breathe={1 + 0.045 * pulse} wingFlex={0.05 * Math.sin(phase) * (tp > 0 ? 1 : 0)} />
      </group>
      {/* tank: glass walls + water */}
      <mesh position={[-0.6, 0.2, 0]}>
        <boxGeometry args={[12.4, 3.4, 3.2]} />
        <meshStandardMaterial color="#cfe8f7" transparent opacity={0.16} roughness={0.05} metalness={0.2} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[-0.6, -1.5 + (H * fill) / 2, 0]} scale={[1, Math.max(0.001, fill), 1]}>
        <boxGeometry args={[12.2, H, 3.0]} />
        <meshStandardMaterial color="#2f86c4" transparent opacity={0.42} roughness={0.1} depthWrite={false} />
      </mesh>
      {/* tank frame */}
      {[-6.8, 5.6].map((x) => [-1.6, 1.6].map((z) => (
        <mesh key={`${x}${z}`} position={[x, 0.2, z]}><boxGeometry args={[0.18, 3.5, 0.18]} /><meshStandardMaterial color="#e0b23a" metalness={0.4} roughness={0.5} /></mesh>
      )))}
      {/* hydraulic jacks under each wingtip */}
      {[-1, 1].map((sd) => (
        <group key={sd} position={[-2.1, -0.6 + 0.12 * Math.sin(phase) * (tp > 0 ? 1 : 0), sd * 4.1]}>
          <mesh><cylinderGeometry args={[0.12, 0.12, 1.6, 16]} /><meshStandardMaterial color="#b8bcc2" metalness={0.7} roughness={0.3} /></mesh>
          <mesh position={[0, -0.9, 0]}><boxGeometry args={[0.8, 0.4, 0.8]} /><meshStandardMaterial color="#e0b23a" /></mesh>
        </group>
      ))}
      {/* pump + pipe + gauge */}
      <group position={[7.5, -0.6, 1.4]}>
        <mesh castShadow><boxGeometry args={[1.4, 2, 1.2]} /><meshStandardMaterial color="#3e6e4c" roughness={0.6} /></mesh>
        <mesh position={[-0.95, 0.6, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.14, 0.14, 0.9, 12]} /><meshStandardMaterial color="#8a8d91" metalness={0.6} /></mesh>
        <Gauge pos={[0, 0.3, 0.62]} angle={0.9 - 1.8 * pulse} />
      </group>
    </>
  );
};

// ---------- 4. The metal splits at the corner of a window ----------
const CrackCorner: React.FC<SceneProps> = ({ t, dur, line, start }) => {
  const at = cue(line, start, 'split');
  const crack = ramp(t, at, at + 0.9, easeOut);
  const p = ramp(t, 0, dur);
  const cam = add3(lerp3([-0.6, -0.5, 5.6], [1.15, 1.25, 2.4], p), shake(t, at, 0.06, 4));
  return (
    <>
      <Cam pos={cam} look={lerp3([0, 0, 0], [A * 0.95, B * 0.95, 0], p)} fov={40} />
      <color attach="background" args={['#87b7de']} />
      <hemisphereLight args={['#dfefff', '#6d6a63', 1.0]} />
      <directionalLight position={[-4, 6, 8]} intensity={2.4} color="#fff3df" castShadow />
      <group rotation={[0, 0, 0]}>
        <SkinPanel />
        <Crack progress={crack} from={[A - 0.05, B - 0.05]} dir={[0.7, 0.75]} />
        <Crack progress={ramp(t, at + 0.25, at + 1.2)} from={[A - 0.05, B - 0.05]} dir={[1, -0.1]} seed={9} length={1.6} />
      </group>
    </>
  );
};

// ---------- 5. Stress flows around the window and piles up in the corners ----------
const StressCorners: React.FC<SceneProps> = ({ t, dur, line, start }) => {
  const gave = cue(line, start, 'gave');
  const p = ramp(t, 0, dur);
  const cam = lerp3([0, -0.2, 7.4], [0.35, 0.3, 4.9], p);
  // each "flight" = one pressure pulse; they speed up
  const ph = Math.PI * 2 * (0.55 * t + 0.05 * t * t);
  const pulse = 0.5 + 0.5 * Math.sin(ph);
  const build = ramp(t, 0.5, gave);
  const lines = useMemo(() => {
    const r = rng(31);
    return Array.from({ length: 15 }, (_, i) => ({ y0: -2.8 + (i / 14) * 5.6, o: r() }));
  }, []);
  const flowY = (x: number, y0: number) => {
    const reach = B + 0.28;
    if (Math.abs(y0) >= reach) return y0;
    const bump = Math.exp(-Math.pow(x / (A + 0.35), 6));
    const sgn = y0 >= 0 ? 1 : -1;
    return y0 + sgn * (reach - Math.abs(y0)) * bump;
  };
  const corners: [number, number][] = [[A, B], [-A, B], [A, -B], [-A, -B]];
  const heat = clamp(build * (0.6 + 0.4 * pulse));
  return (
    <>
      <Cam pos={cam} look={[0.1, 0.1, 0]} fov={40} />
      <color attach="background" args={['#87b7de']} />
      <hemisphereLight args={['#dfefff', '#6d6a63', 0.9]} />
      <directionalLight position={[-4, 6, 8]} intensity={2.0} color="#fff3df" />
      <SkinPanel />
      {/* flowing stress particles */}
      {lines.map((ln, i) =>
        Array.from({ length: 20 }, (_, k) => {
          const x = ((((k / 20 + ln.o + t * 0.22) % 1) + 1) % 1) * 7 - 3.5;
          const y = flowY(x, ln.y0);
          const ang = Math.atan2(flowY(x + 0.02, ln.y0) - y, 0.02);
          const dc = Math.min(...corners.map(([cx, cy]) => Math.hypot(x - Math.sign(x || 1) * Math.abs(cx), y - Math.sign(y || 1) * Math.abs(cy))));
          const hot = clamp(1 - dc / 0.9) * (0.3 + heat);
          const col = new THREE.Color('#3fc6ff').lerp(new THREE.Color('#ff3b1f'), clamp(hot * 1.3));
          return (
            <mesh key={`${i}-${k}`} position={[x, y, 0.08]} rotation={[0, 0, ang]} scale={[1 + hot * 0.6, 1 + hot, 1]}>
              <boxGeometry args={[0.2, 0.03, 0.02]} />
              <meshBasicMaterial color={col} />
            </mesh>
          );
        }),
      )}
      {/* corner hot spots */}
      {corners.map(([cx, cy], i) => (
        <group key={i} position={[cx * 0.96, cy * 0.96, 0.1]}>
          <mesh scale={0.08 + 0.13 * heat}>
            <sphereGeometry args={[1, 20, 14]} />
            <meshBasicMaterial color="#ff4a26" transparent opacity={0.3 + 0.4 * heat} depthWrite={false} />
          </mesh>
          <pointLight intensity={heat * 2.5} color="#ff5a2a" distance={1.6} />
        </group>
      ))}
      <Crack progress={ramp(t, gave, gave + 0.8, easeOut)} from={[A - 0.05, B - 0.05]} dir={[0.7, 0.75]} />
    </>
  );
};

// ---------- 6. Today: every window is round ----------
const RoundWindow: React.FC<SceneProps> = ({ t, dur }) => {
  const p = ramp(t, 0, dur);
  const wall = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-8, -6); s.lineTo(8, -6); s.lineTo(8, 6); s.lineTo(-8, 6); s.closePath();
    for (const x of [0, 2.6, -2.6]) {
      const h = new THREE.Path();
      h.absellipse(x, 0.2, 0.55, 0.78, 0, Math.PI * 2, false, 0);
      s.holes.push(h);
    }
    return new THREE.ExtrudeGeometry(s, { depth: 0.25, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, curveSegments: 48 });
  }, []);
  const cam = lerp3([-1.7, -0.1, 4.6], [0, 0.18, 1.55], p);
  return (
    <>
      <Cam pos={cam} look={lerp3([0.2, 0.1, 0], [0, 0.2, -1], p)} fov={44} />
      <Sky top="#33507e" mid="#ffb36b" bottom="#e8855c" />
      <fog attach="fog" args={['#f2a36c', 30, 160]} />
      <hemisphereLight args={['#ffe2c4', '#5b4a44', 0.8]} />
      <pointLight position={[0, 2.5, 3]} intensity={14} color="#ffe9cf" distance={12} />
      <directionalLight position={[-6, 2, -20]} intensity={2.2} color="#ffb070" />
      {/* outside: sunset clouds drifting below */}
      <group position={[0, 0, -10]}>
        <Clouds offset={t * 6} y={[-22, -8]} spread={120} color="#ffd0b0" seed={17} count={22} />
      </group>
      {/* cabin wall with round windows */}
      <mesh geometry={wall} position={[0, 0, -0.25]} receiveShadow>
        <meshStandardMaterial color="#efe8dc" roughness={0.7} />
      </mesh>
      {[0, 2.6, -2.6].map((x) => (
        <group key={x} position={[x, 0.2, 0.02]}>
          <mesh scale={[0.55 / 0.66, 0.78 / 0.66, 1]}>
            <torusGeometry args={[0.66, 0.09, 16, 64]} />
            <meshStandardMaterial color="#d9d1c3" roughness={0.5} />
          </mesh>
          {/* window shade, partly up */}
          <mesh position={[0, 0.62, -0.05]}>
            <boxGeometry args={[1.0, 0.3, 0.02]} />
            <meshStandardMaterial color="#e7e1d5" />
          </mesh>
        </group>
      ))}
      {/* seat back in the foreground */}
      <group position={[-1.9, -1.6, 1.1]}>
        <mesh castShadow><boxGeometry args={[1.3, 2.4, 0.5]} /><meshStandardMaterial color="#27466e" roughness={0.8} /></mesh>
        <mesh position={[0, 1.35, 0]}><boxGeometry args={[1.1, 0.5, 0.45]} /><meshStandardMaterial color="#e9e4da" roughness={0.9} /></mesh>
      </group>
    </>
  );
};

export const SCENES: Record<string, React.FC<SceneProps>> = {
  skyBreakup: SkyBreakup,
  secondComet: SecondComet,
  waterTank: WaterTank,
  crackCorner: CrackCorner,
  stressCorners: StressCorners,
  roundWindow: RoundWindow,
};
export { roundedRect };
