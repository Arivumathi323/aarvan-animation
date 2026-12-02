import React, { useLayoutEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { rng } from '../lib';

/** Sets the camera every frame (deterministic, Remotion-friendly). */
export const Cam: React.FC<{ pos: number[]; look: number[]; fov?: number; roll?: number }> = ({ pos, look, fov = 40, roll = 0 }) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  useLayoutEffect(() => {
    camera.position.set(pos[0], pos[1], pos[2]);
    camera.up.set(Math.sin(roll), Math.cos(roll), 0);
    camera.lookAt(look[0], look[1], look[2]);
    camera.fov = fov;
    camera.near = 0.05;
    camera.far = 600;
    camera.updateProjectionMatrix();
  });
  return null;
};

/** vertical gradient sky dome */
export const Sky: React.FC<{ top: string; mid: string; bottom: string }> = ({ top, mid, bottom }) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: { top: { value: new THREE.Color(top) }, mid: { value: new THREE.Color(mid) }, bottom: { value: new THREE.Color(bottom) } },
        vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
        fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 bottom; varying vec3 vP;
          void main(){ float h = vP.y; vec3 c = h > 0.0 ? mix(mid, top, smoothstep(0.0, 0.6, h)) : mix(mid, bottom, smoothstep(0.0, 0.25, -h));
          gl_FragColor = vec4(c, 1.0); }`,
      }),
    [top, mid, bottom],
  );
  return (
    <mesh material={mat} renderOrder={-1}>
      <sphereGeometry args={[400, 32, 16]} />
    </mesh>
  );
};

export const Sea: React.FC<{ y?: number; color?: string; offset?: number }> = ({ y = -40, color = '#1f5f8b', offset = 0 }) => {
  const waves = useMemo(() => {
    const r = rng(5);
    return Array.from({ length: 160 }, () => ({ x: (r() - 0.5) * 500, z: (r() - 0.5) * 500, s: 1 + r() * 3 }));
  }, []);
  return (
    <group position={[0, y, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[1200, 1200]} />
        <meshStandardMaterial color={color} roughness={0.35} metalness={0.1} />
      </mesh>
      {waves.map((w, i) => (
        <mesh key={i} position={[((w.x - offset + 250) % 500 + 500) % 500 - 250, 0.05, w.z]} rotation={[-Math.PI / 2, 0, 0]} scale={[w.s * 2, w.s * 0.3, 1]}>
          <circleGeometry args={[1, 12]} />
          <meshBasicMaterial color="#d9eef7" transparent opacity={0.35} />
        </mesh>
      ))}
    </group>
  );
};

/** puffy clay clouds; `offset` slides them along -x to show speed */
export const Clouds: React.FC<{ count?: number; offset?: number; spread?: number; y?: [number, number]; color?: string; seed?: number }> = ({
  count = 26, offset = 0, spread = 160, y = [-25, 10], color = '#ffffff', seed = 9,
}) => {
  const clouds = useMemo(() => {
    const r = rng(seed);
    return Array.from({ length: count }, () => ({
      x: (r() - 0.5) * spread * 2,
      y: y[0] + r() * (y[1] - y[0]),
      z: -10 - r() * spread,
      puffs: Array.from({ length: 5 + Math.floor(r() * 4) }, () => ({ x: (r() - 0.5) * 9, y: r() * 1.6, z: (r() - 0.5) * 4, s: 1.6 + r() * 2.2 })),
    }));
  }, [count, spread, y, seed]);
  const W = spread * 2;
  return (
    <>
      {clouds.map((c, i) => {
        const x = (((c.x - offset + spread) % W) + W) % W - spread;
        return (
          <group key={i} position={[x, c.y, c.z]}>
            {c.puffs.map((p, j) => (
              <mesh key={j} position={[p.x, p.y, p.z]} scale={[p.s * 1.2, p.s * 0.75, p.s]}>
                <sphereGeometry args={[1, 18, 12]} />
                <meshStandardMaterial color={color} roughness={1} />
              </mesh>
            ))}
          </group>
        );
      })}
    </>
  );
};

/** standard daylight rig with soft shadows */
export const SunLight: React.FC<{ color?: string; intensity?: number; pos?: [number, number, number]; sky?: string; ground?: string; amb?: number }> = ({
  color = '#fff4e0', intensity = 2.6, pos = [10, 18, 8], sky = '#cfe6ff', ground = '#5a6b7a', amb = 0.9,
}) => (
  <>
    <hemisphereLight args={[sky, ground, amb]} />
    <directionalLight color={color} intensity={intensity} position={pos} castShadow shadow-mapSize={[2048, 2048]}
      shadow-camera-left={-12} shadow-camera-right={12} shadow-camera-top={12} shadow-camera-bottom={-12} shadow-bias={-0.0004} />
  </>
);
