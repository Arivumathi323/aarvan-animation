import React, { useLayoutEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { GroundedSkybox } from 'three/examples/jsm/objects/GroundedSkybox.js';
import { Bloom, BrightnessContrast, ChromaticAberration, DepthOfField, EffectComposer, HueSaturation, Noise, ToneMapping, Vignette } from '@react-three/postprocessing';
import { BlendFunction, ToneMappingMode } from 'postprocessing';
import { softPuff, useHDR, waveNormals } from './assets';
import { rng } from '../lib';

/** Real-world lighting + background from a Poly Haven HDRI. */
export const HDRI: React.FC<{
  file: string; rotY?: number; env?: number; bg?: number; blur?: number; background?: boolean;
  ground?: { height: number; radius: number };
}> = ({ file, rotY = 0, env = 1, bg = 1, blur = 0, background = true, ground }) => {
  const scene = useThree((s) => s.scene);
  const tex = useHDR(file);
  const sky = useMemo(() => (tex && ground ? new GroundedSkybox(tex, ground.height, ground.radius) : null), [tex, ground?.height, ground?.radius]);
  useLayoutEffect(() => {
    if (!tex) return;
    scene.environment = tex;
    scene.environmentIntensity = env;
    scene.environmentRotation.set(0, rotY, 0);
    scene.background = background && !ground ? tex : null;
    scene.backgroundIntensity = bg;
    scene.backgroundBlurriness = blur;
    scene.backgroundRotation.set(0, rotY, 0);
  });
  if (!sky) return null;
  (sky.material as THREE.MeshBasicMaterial).color.setScalar(bg);
  return <primitive object={sky} position={[0, ground!.height - 0.01, 0]} rotation={[0, rotY, 0]} />;
};

/** The film look: depth of field, bloom, grade, ACES tone mapping, vignette, grain. */
export const FilmLook: React.FC<{ focus?: number; range?: number; bokeh?: number; bloom?: number; sat?: number; contrast?: number; ca?: number }> = ({
  focus, range = 6, bokeh = 3, bloom = 0.6, sat = 0.05, contrast = 0.1, ca = 0.0006,
}) => {
  const offset = useMemo(() => new THREE.Vector2(ca, ca * 0.6), [ca]);
  const fx = [
    focus !== undefined ? <DepthOfField key="dof" worldFocusDistance={focus} worldFocusRange={range} bokehScale={bokeh} /> : null,
    <Bloom key="bloom" intensity={bloom} luminanceThreshold={0.9} luminanceSmoothing={0.2} mipmapBlur />,
    <ChromaticAberration key="ca" offset={offset} radialModulation={false} modulationOffset={0} />,
    <HueSaturation key="hs" saturation={sat} />,
    <BrightnessContrast key="bc" contrast={contrast} />,
    <ToneMapping key="tm" mode={ToneMappingMode.ACES_FILMIC} />,
    <Vignette key="vig" offset={0.28} darkness={0.62} />,
    <Noise key="grain" premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.35} />,
  ].filter(Boolean) as React.ReactElement[];
  return <EffectComposer multisampling={4}>{fx}</EffectComposer>;
};

/** Reflective ocean with moving procedural waves. */
export const Ocean: React.FC<{ y?: number; t: number; color?: string; speed?: number }> = ({ y = -60, t, color = '#0c3550', speed = 0.02 }) => {
  const normals = useMemo(() => {
    const n = waveNormals().clone();
    n.repeat.set(220, 220);
    n.needsUpdate = true;
    return n;
  }, []);
  normals.offset.set(t * speed, t * speed * 0.4);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y, 0]}>
      <circleGeometry args={[4000, 64]} />
      <meshPhysicalMaterial color={color} roughness={0.08} metalness={0} normalMap={normals} normalScale={new THREE.Vector2(0.35, 0.35)} clearcoat={1} clearcoatRoughness={0.1} envMapIntensity={1.2} />
    </mesh>
  );
};

/** Soft vapour clouds as billboard sprites, sliding along -x with `offset` to sell speed. */
export const CloudLayer: React.FC<{ offset: number; count?: number; spread?: number; y?: [number, number]; z?: [number, number]; color?: string; opacity?: number; size?: [number, number]; seed?: number }> = ({
  offset, count = 40, spread = 220, y = [-30, -6], z = [-160, 40], color = '#ffffff', opacity = 0.85, size = [14, 40], seed = 3,
}) => {
  const tex = useMemo(() => softPuff(), []);
  const items = useMemo(() => {
    const r = rng(seed);
    return Array.from({ length: count }, () => ({
      x: (r() - 0.5) * spread * 2, y: y[0] + r() * (y[1] - y[0]), z: z[0] + r() * (z[1] - z[0]),
      puffs: Array.from({ length: 4 + Math.floor(r() * 4) }, () => ({ dx: (r() - 0.5) * 1.6, dy: (r() - 0.5) * 0.35, s: 0.5 + r() * 0.6 })),
      s: size[0] + r() * (size[1] - size[0]),
    }));
  }, [count, spread, seed]);
  const W = spread * 2;
  return (
    <>
      {items.map((c, i) => {
        const x = (((c.x - offset + spread) % W) + W) % W - spread;
        return c.puffs.map((p, j) => (
          <sprite key={`${i}-${j}`} position={[x + p.dx * c.s, c.y + p.dy * c.s, c.z]} scale={[c.s * p.s * 1.6, c.s * p.s, 1]}>
            <spriteMaterial map={tex} color={color} transparent opacity={opacity} depthWrite={false} fog />
          </sprite>
        ));
      })}
    </>
  );
};

/** Fireball + smoke + vapour burst; t = seconds since the explosion. */
export const Explosion: React.FC<{ t: number; at?: [number, number, number]; scale?: number; seed?: number }> = ({ t, at = [0, 0, 0], scale = 1, seed = 5 }) => {
  const tex = useMemo(() => softPuff(), []);
  const parts = useMemo(() => {
    const r = rng(seed);
    return Array.from({ length: 36 }, (_, i) => ({
      d: [(r() - 0.5) * 2, (r() - 0.4) * 1.4, (r() - 0.5) * 2],
      kind: i < 12 ? 'fire' : i < 28 ? 'smoke' : 'vapour',
      s: 0.6 + r() * 0.9,
      delay: r() * 0.25,
    }));
  }, [seed]);
  if (t <= 0 || t > 6) return null;
  return (
    <group position={at} scale={scale}>
      {parts.map((p, i) => {
        const lt = t - p.delay;
        if (lt <= 0) return null;
        if (p.kind === 'fire') {
          if (lt > 1.1) return null;
          const k = 1 - Math.exp(-lt * 6);
          const op = Math.max(0, 1 - lt / 1.1);
          return (
            <sprite key={i} position={[p.d[0] * 1.6 * k, p.d[1] * 1.6 * k, p.d[2] * 1.6 * k]} scale={p.s * (0.6 + 2.2 * k)}>
              <spriteMaterial map={tex} color={lt < 0.25 ? '#fff1c2' : '#ff8a2a'} transparent opacity={op} blending={THREE.AdditiveBlending} depthWrite={false} />
            </sprite>
          );
        }
        const k = 1 - Math.exp(-lt * 1.4);
        const op = Math.max(0, (p.kind === 'smoke' ? 0.75 : 0.5) * (1 - lt / 6));
        return (
          <sprite key={i} position={[p.d[0] * 3.2 * k - lt * 1.2, p.d[1] * 2.4 * k + lt * 0.25, p.d[2] * 3.2 * k]} scale={p.s * (0.8 + 3.5 * k)}>
            <spriteMaterial map={tex} color={p.kind === 'smoke' ? '#3a3633' : '#e9eef2'} transparent opacity={op} depthWrite={false} />
          </sprite>
        );
      })}
    </group>
  );
};
