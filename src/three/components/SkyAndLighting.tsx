import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { SKY_STARS_3D } from '../storyChoreography';
import { useForestStage } from './sceneContext';

/**
 * Renders procedural HDRI IBL lighting (zero external URL fetches),
 * moonlight three-point directional/hemisphere rig with soft PCF shadows,
 * exponential horizon fog, aurora twilight sky dome, 3D starfield, and crescent moon.
 */
export function SkyAndLighting() {
  const { textures, storyRef, isSoftwareGl } = useForestStage();

  const hemiRef = useRef<THREE.HemisphereLight>(null);
  const keyRef = useRef<THREE.DirectionalLight>(null);
  const rimRef = useRef<THREE.DirectionalLight>(null);
  const fogRef = useRef<THREE.FogExp2>(null);
  const moonGroupRef = useRef<THREE.Group>(null);
  const moonGlowRef = useRef<THREE.Sprite>(null);
  const starGeoRef = useRef<THREE.BufferGeometry>(null);

  const skyUniforms = useMemo(
    () => ({
      uReveal: { value: 0 },
      uRadiance: { value: 0 },
      uTime: { value: 0 },
    }),
    []
  );

  const { starPositions, starColors } = useMemo(() => {
    const pos = new Float32Array(SKY_STARS_3D.length * 3);
    const col = new Float32Array(SKY_STARS_3D.length * 3);
    SKY_STARS_3D.forEach((s, i) => {
      pos[i * 3] = s.x;
      pos[i * 3 + 1] = s.y;
      pos[i * 3 + 2] = s.z;
      col[i * 3] = 0.72;
      col[i * 3 + 1] = 0.88;
      col[i * 3 + 2] = 1.0;
    });
    return { starPositions: pos, starColors: col };
  }, []);

  useFrame((state) => {
    const story = storyRef.current;
    const t = state.clock.elapsedTime;

    skyUniforms.uReveal.value = story.backdropReveal;
    skyUniforms.uRadiance.value = story.natureRadiance;
    skyUniforms.uTime.value = t;

    if (fogRef.current) {
      fogRef.current.density = 0.013 + (1 - story.backdropReveal) * 0.028 + story.mistStrength * 0.005;
    }

    if (hemiRef.current) hemiRef.current.intensity = 0.32 + story.ambientLightScale * 0.65;
    if (keyRef.current) keyRef.current.intensity = 0.32 + story.ambientLightScale * 1.2;
    if (rimRef.current) rimRef.current.intensity = 0.2 + story.natureRadiance * 0.6;

    if (moonGroupRef.current) {
      moonGroupRef.current.visible = story.backdropReveal > 0.04;
    }
    if (moonGlowRef.current) {
      moonGlowRef.current.scale.setScalar(13 * story.moonHaloScale);
    }

    const colAttr = starGeoRef.current?.attributes.color as THREE.BufferAttribute | undefined;
    if (colAttr) {
      for (let i = 0; i < SKY_STARS_3D.length; i++) {
        const s = SKY_STARS_3D[i];
        let bright = 0;
        if (story.sceneId === 'scene1' && story.backdropReveal < 0.2) {
          if (story.localFrame >= s.appearFrame && story.localFrame < s.dieFrame) {
            const fadeOut = Math.min(1, (s.dieFrame - story.localFrame) / 16);
            bright = fadeOut * (s.bright ? 1.0 : 0.65);
          }
        } else {
          const twinkle = 0.65 + 0.35 * Math.sin(t * 2.2 + i * 0.7);
          bright = story.backdropReveal * twinkle * (s.bright ? 0.95 : 0.55);
        }
        colAttr.setXYZ(i, bright * 0.74, bright * 0.9, bright * 1.0);
      }
      colAttr.needsUpdate = true;
    }
  });

  return (
    <>
      <color attach="background" args={['#040712']} />
      <fogExp2 ref={fogRef} attach="fog" args={['#060a14', 0.022]} />

      {/* Procedural HDRI Environment Lighting via drei Lightformers (HDR intensity > 1) */}
      <Environment resolution={256} frames={1}>
        <color attach="background" args={['#050916']} />
        <Lightformer
          form="ring"
          intensity={3.2}
          color="#dcebff"
          scale={[14, 14, 1]}
          position={[12, 16, -24]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.65}
          color="#46b59f"
          scale={[26, 6, 1]}
          position={[-14, 11, -18]}
          target={[0, 1, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.15}
          color="#9ebeff"
          scale={[24, 12, 1]}
          position={[0, 18, 6]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={0.45}
          color="#163438"
          scale={[32, 32, 1]}
          position={[0, -6, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        />
      </Environment>

      {/* Three-Point Twilight & Moonlight Rig */}
      <hemisphereLight ref={hemiRef} args={['#8bb6f6', '#162d2c', 0.72]} />
      <directionalLight
        ref={keyRef}
        color="#dbe9ff"
        intensity={1.45}
        position={[16, 22, -14]}
        castShadow={!isSoftwareGl}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-near={2}
        shadow-camera-far={65}
        shadow-camera-left={-16}
        shadow-camera-right={16}
        shadow-camera-top={16}
        shadow-camera-bottom={-16}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
        shadow-radius={3.5}
      />
      <directionalLight ref={rimRef} color="#6ab29c" intensity={0.48} position={[-14, 10, 12]} />

      {/* Atmospheric Twilight & Aurora Sky Dome */}
      <mesh>
        <sphereGeometry args={[95, 36, 24]} />
        <shaderMaterial
          side={THREE.BackSide}
          depthWrite={false}
          uniforms={skyUniforms}
          vertexShader={`
            varying vec3 vWorldPos;
            void main() {
              vWorldPos = position;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `}
          fragmentShader={`
            varying vec3 vWorldPos;
            uniform float uReveal;
            uniform float uRadiance;
            uniform float uTime;
            void main() {
              float h = clamp(normalize(vWorldPos).y, 0.0, 1.0);
              vec3 nightBottom = vec3(0.03, 0.05, 0.14);
              vec3 nightTop = vec3(0.01, 0.02, 0.06);
              vec3 litBottom = mix(vec3(0.08, 0.14, 0.30), vec3(0.11, 0.25, 0.36), uRadiance);
              vec3 litTop = vec3(0.02, 0.04, 0.12);
              vec3 sky = mix(mix(nightBottom, nightTop, pow(h, 0.65)), mix(litBottom, litTop, pow(h, 0.65)), uReveal);
              float aurora = sin(vWorldPos.x * 0.09 + uTime * 0.7) * cos(vWorldPos.z * 0.06 - uTime * 0.5);
              float band = smoothstep(0.08, 0.32, h) * smoothstep(0.65, 0.25, h) * max(0.0, aurora);
              sky += vec3(0.12, 0.48, 0.45) * band * uRadiance * 0.45 * uReveal;
              gl_FragColor = vec4(sky, 1.0);
            }
          `}
        />
      </mesh>

      {/* Luminous Crescent Moon Sprite (transparent dark limb) + Soft Halo */}
      <group ref={moonGroupRef} position={[12.2, 7.8, -34]}>
        <sprite ref={moonGlowRef} scale={[13, 13, 1]}>
          <spriteMaterial
            map={textures.starGlow}
            color="#98c2f8"
            transparent
            opacity={0.72}
            depthWrite={false}
            fog={false}
            blending={THREE.AdditiveBlending}
          />
        </sprite>
        <sprite scale={[5.2, 5.2, 1]}>
          <spriteMaterial
            map={textures.crescentMoon}
            transparent
            depthWrite={false}
            fog={false}
            toneMapped={false}
          />
        </sprite>
      </group>

      {/* 3D Celestial Starfield */}
      <points>
        <bufferGeometry ref={starGeoRef}>
          <bufferAttribute attach="attributes-position" args={[starPositions, 3]} />
          <bufferAttribute attach="attributes-color" args={[starColors, 3]} />
        </bufferGeometry>
        <pointsMaterial
          size={0.85}
          map={textures.starGlow}
          vertexColors
          transparent
          depthWrite={false}
          fog={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </>
  );
}
