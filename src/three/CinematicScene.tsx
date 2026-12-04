import { Component, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, PerformanceMonitor, Sparkles, useTexture } from '@react-three/drei';
import { Bloom, EffectComposer, SSAO, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import { getTimelineEntryAtFrame } from '../animation/timeline';
import { generateFallbackForestPlacementData, generateForestPlacementData } from '../wasm/worldGenerator';

interface CinematicSceneProps {
  frameRef: React.MutableRefObject<number>;
  frame: number;
  isPlaying: boolean;
}

class SceneErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Keep the rest of the animation studio usable if a remote texture fails.
  }

  render() {
    if (this.state.hasError) {
      return <div className="flex h-full items-center justify-center bg-[#101b19] px-6 text-center text-sm text-[#c7d7c8]">The 3D assets could not be loaded. Check the connection and reload Compact.</div>;
    }
    return this.props.children;
  }
}

const GROUND_TEXTURES = {
  map: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/forrest_ground_01/forrest_ground_01_diff_1k.jpg',
  normalMap: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/forrest_ground_01/forrest_ground_01_nor_gl_1k.jpg',
  roughnessMap: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/forrest_ground_01/forrest_ground_01_rough_1k.jpg',
  aoMap: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/forrest_ground_01/forrest_ground_01_ao_1k.jpg',
};

function ForestFloor() {
  const textures = useTexture(GROUND_TEXTURES);
  const geometry = useMemo(() => {
    const plane = new THREE.PlaneGeometry(90, 90, 1, 1);
    plane.setAttribute('uv2', plane.attributes.uv);
    return plane;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useMemo(() => {
    Object.values(textures).forEach((texture) => {
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.set(36, 36);
      texture.anisotropy = 4;
    });
    textures.map.colorSpace = THREE.SRGBColorSpace;
    return textures;
  }, [textures]);

  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, -0.12, 0]} receiveShadow>
      <primitive object={geometry} attach="geometry" />
      <meshStandardMaterial
        map={textures.map}
        normalMap={textures.normalMap}
        roughnessMap={textures.roughnessMap}
        aoMap={textures.aoMap}
        roughness={1}
        metalness={0}
      />
    </mesh>
  );
}

function ForestInstances() {
  const [placementData, setPlacementData] = useState(() => generateFallbackForestPlacementData(91827, 64));
  useEffect(() => {
    let active = true;
    void generateForestPlacementData(91827, 64).then((data) => {
      if (active) setPlacementData(data);
    });
    return () => { active = false; };
  }, []);

  const barkTextures = useTexture({
    map: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/tree_bark_03/tree_bark_03_diff_1k.jpg',
    normalMap: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/tree_bark_03/tree_bark_03_nor_gl_1k.jpg',
    roughnessMap: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/tree_bark_03/tree_bark_03_rough_1k.jpg',
  });
  barkTextures.map.colorSpace = THREE.SRGBColorSpace;
  barkTextures.map.wrapS = barkTextures.map.wrapT = THREE.RepeatWrapping;
  barkTextures.normalMap.wrapS = barkTextures.normalMap.wrapT = THREE.RepeatWrapping;
  barkTextures.roughnessMap.wrapS = barkTextures.roughnessMap.wrapT = THREE.RepeatWrapping;
  barkTextures.map.repeat.set(1, 6);
  barkTextures.normalMap.repeat.set(1, 6);
  barkTextures.roughnessMap.repeat.set(1, 6);
  const trunks = useRef<THREE.InstancedMesh>(null);
  const crowns = useRef<THREE.InstancedMesh>(null);
  const rocks = useRef<THREE.InstancedMesh>(null);

  const trees = useMemo(() => {
    const trunk = new THREE.Object3D();
    const crown = new THREE.Object3D();
    const trunkMatrices: THREE.Matrix4[] = [];
    const crownMatrices: THREE.Matrix4[] = [];

    for (let i = 0; i < placementData.length / 4; i += 1) {
      const x = placementData[i * 4];
      const z = placementData[i * 4 + 1];
      const scale = placementData[i * 4 + 2];
      const rotation = placementData[i * 4 + 3];
      const height = 3.2 + scale * 1.8;
      const width = 0.7 + scale * 0.5;
      trunk.position.set(x, height * 0.5 - 0.1, z);
      trunk.rotation.set(0, rotation, Math.sin(rotation) * 0.035);
      trunk.scale.set(width * 0.28, height, width * 0.28);
      trunk.updateMatrix();
      trunkMatrices.push(trunk.matrix.clone());

      for (let cluster = 0; cluster < 3; cluster += 1) {
        const offset = cluster - 1;
        crown.position.set(x + offset * width * 0.34, height + 0.12 - Math.abs(offset) * 0.16, z + (cluster === 1 ? width * 0.2 : -width * 0.12));
        crown.rotation.set(0, rotation + cluster * 0.7, 0);
        crown.scale.set(width * (0.78 + cluster * 0.04), height * (0.29 + cluster * 0.015), width * 0.72);
        crown.updateMatrix();
        crownMatrices.push(crown.matrix.clone());
      }
    }
    return { trunkMatrices, crownMatrices };
  }, [placementData]);

  const rockMatrices = useMemo(() => {
    const dummy = new THREE.Object3D();
    const matrices: THREE.Matrix4[] = [];
    let seed = 3341;
    const random = () => {
      seed = (seed * 1103515245 + 12345) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 44; i += 1) {
      const angle = random() * Math.PI * 2;
      const radius = 3 + random() * 22;
      dummy.position.set(Math.cos(angle) * radius, -0.02, Math.sin(angle) * radius - 3);
      dummy.rotation.set(random() * 0.4, random() * Math.PI, random() * 0.4);
      const scale = 0.18 + random() * 0.58;
      dummy.scale.set(scale * (0.8 + random() * 0.6), scale * 0.65, scale);
      dummy.updateMatrix();
      matrices.push(dummy.matrix.clone());
    }
    return matrices;
  }, []);

  useLayoutEffect(() => {
    trees.trunkMatrices.forEach((matrix, index) => trunks.current?.setMatrixAt(index, matrix));
    trees.crownMatrices.forEach((matrix, index) => crowns.current?.setMatrixAt(index, matrix));
    rockMatrices.forEach((matrix, index) => rocks.current?.setMatrixAt(index, matrix));
    if (trunks.current) trunks.current.instanceMatrix.needsUpdate = true;
    if (crowns.current) crowns.current.instanceMatrix.needsUpdate = true;
    if (rocks.current) rocks.current.instanceMatrix.needsUpdate = true;
  }, [trees, rockMatrices]);

  return (
    <group>
      <instancedMesh ref={trunks} args={[undefined, undefined, trees.trunkMatrices.length]} castShadow receiveShadow>
        <cylinderGeometry args={[0.28, 0.42, 1, 18, 3]} />
        <meshStandardMaterial map={barkTextures.map} normalMap={barkTextures.normalMap} roughnessMap={barkTextures.roughnessMap} roughness={0.94} />
      </instancedMesh>
      <instancedMesh ref={crowns} args={[undefined, undefined, trees.crownMatrices.length]} castShadow>
        <sphereGeometry args={[1, 28, 22]} />
        <meshStandardMaterial color="#173b2d" roughness={0.88} />
      </instancedMesh>
      <instancedMesh ref={rocks} args={[undefined, undefined, rockMatrices.length]} castShadow receiveShadow>
        <dodecahedronGeometry args={[1, 3]} />
        <meshStandardMaterial color="#48524a" roughness={0.96} />
      </instancedMesh>
    </group>
  );
}

function Stream() {
  return (
    <group position={[0, -0.015, 1.5]} rotation-y={-0.22}>
      <mesh receiveShadow>
        <boxGeometry args={[1.5, 0.035, 25]} />
        <meshPhysicalMaterial
          color="#315b59"
          roughness={0.16}
          metalness={0.12}
          clearcoat={0.9}
          clearcoatRoughness={0.12}
          transparent
          opacity={0.84}
        />
      </mesh>
      <pointLight position={[0, 0.5, 0]} color="#7fc7ad" intensity={1.1} distance={8} />
    </group>
  );
}

function Spirit({ nature = false }: { nature?: boolean }) {
  const color = nature ? '#a6f0a6' : '#a8dfff';
  return (
    <group>
      <mesh position={[0, 1.45, 0]} castShadow>
        <sphereGeometry args={[0.38, 32, 24]} />
        <meshPhysicalMaterial color={nature ? '#b7c99d' : '#d9eaff'} roughness={0.36} metalness={0.02} clearcoat={0.5} />
      </mesh>
      <mesh position={[0, 0.78, 0]} castShadow>
        <capsuleGeometry args={[0.31, 0.75, 8, 16]} />
        <meshPhysicalMaterial color={nature ? '#496f45' : '#5e7b9e'} roughness={0.62} clearcoat={0.22} />
      </mesh>
      <mesh position={[0, 0.72, -0.13]} scale={[0.58, 0.92, 0.34]} castShadow>
        <sphereGeometry args={[1, 32, 24]} />
        <meshPhysicalMaterial color={color} roughness={0.28} transparent opacity={0.24} transmission={0.38} thickness={0.7} />
      </mesh>
      <mesh position={[-0.13, 1.49, 0.33]}>
        <sphereGeometry args={[0.035, 12, 10]} />
        <meshBasicMaterial color="#17232a" />
      </mesh>
      <mesh position={[0.13, 1.49, 0.33]}>
        <sphereGeometry args={[0.035, 12, 10]} />
        <meshBasicMaterial color="#17232a" />
      </mesh>
      <pointLight position={[0, 1.1, 0.35]} color={color} intensity={nature ? 1.1 : 1.7} distance={4} />
    </group>
  );
}

function SceneDirector({ frameRef, frame }: CinematicSceneProps) {
  const boy = useRef<THREE.Group>(null);
  const girl = useRef<THREE.Group>(null);
  const fallingStar = useRef<THREE.Group>(null);
  const aura = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const currentFrame = Math.floor(frameRef.current);
    const entry = getTimelineEntryAtFrame(currentFrame);
    const progress = Math.min(1, Math.max(0, (currentFrame - entry.startFrame) / Math.max(1, entry.endFrame - entry.startFrame)));
    const time = state.clock.elapsedTime;

    if (fallingStar.current) {
      fallingStar.current.visible = entry.scene.id === 'scene1';
      fallingStar.current.position.y = 13 - progress * 13;
      fallingStar.current.position.x = Math.sin(progress * Math.PI) * 1.5;
    }

    if (boy.current) {
      const visible = entry.scene.id !== 'scene1' && entry.scene.id !== 'end';
      boy.current.visible = visible;
      boy.current.position.x = entry.scene.id === 'scene3' ? -0.85 : -0.3;
      boy.current.position.y = 0.08 + Math.sin(time * 1.25) * 0.08;
      const fade = entry.scene.id === 'scene5' ? 1 - progress : entry.scene.id === 'scene4' ? 1 - progress * 0.48 : 1;
      boy.current.scale.setScalar(Math.max(0.001, fade));
    }

    if (girl.current) {
      girl.current.visible = ['scene3', 'scene4', 'scene5', 'scene6', 'end'].includes(entry.scene.id);
      girl.current.position.x = entry.scene.id === 'scene6' ? 0.1 : 0.9;
      girl.current.position.y = entry.scene.id === 'scene6' ? 0.5 + progress * 1.3 : 0.04 + Math.sin(time * 1.1 + 1) * 0.06;
    }

    if (aura.current) {
      aura.current.visible = entry.scene.id === 'scene6' || entry.scene.id === 'end';
      const pulse = 1 + Math.sin(time * 1.7) * 0.08;
      aura.current.scale.set(2.2 * pulse, 0.12 * pulse, 2.2 * pulse);
      const material = aura.current.material as THREE.MeshBasicMaterial;
      material.opacity = entry.scene.id === 'scene6' ? 0.28 + progress * 0.3 : 0.18;
    }
  });

  return (
    <group>
      <group ref={fallingStar} position={[0, 12, 0]}>
        <mesh>
          <icosahedronGeometry args={[0.38, 2]} />
          <meshStandardMaterial color="#fff4c7" emissive="#ffc96a" emissiveIntensity={5} roughness={0.2} />
        </mesh>
        <pointLight color="#ffce80" intensity={5} distance={12} />
      </group>
      <group ref={boy} position={[-0.3, 0, 0]}>
        <Spirit />
      </group>
      <group ref={girl} position={[0.9, 0, -0.25]}>
        <Spirit nature />
      </group>
      <mesh ref={aura} rotation-x={-Math.PI / 2} position={[0, 0.04, 0]}>
        <ringGeometry args={[1, 1.25, 64]} />
        <meshBasicMaterial color="#9be6a0" transparent opacity={0.3} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

function ForestWorld({ frameRef, frame, isPlaying, isMobile }: CinematicSceneProps & { isMobile: boolean }) {
  return (
    <>
      <color attach="background" args={['#101b19']} />
      <fog attach="fog" args={['#17251f', 9, 38]} />
      <Environment preset="forest" background={false} />
      <ambientLight intensity={0.48} color="#c5d7ca" />
      <hemisphereLight args={['#b7d4dc', '#17251c', 1.15]} />
      <directionalLight
        position={[-8, 14, 7]}
        intensity={2.2}
        color="#ffe4b7"
        castShadow
        shadow-mapSize-width={isMobile ? 512 : 1024}
        shadow-mapSize-height={isMobile ? 512 : 1024}
        shadow-camera-far={45}
        shadow-camera-left={-20}
        shadow-camera-right={20}
        shadow-camera-top={20}
        shadow-camera-bottom={-20}
      />
      <ForestFloor />
      <ForestInstances />
      <Stream />
      <SceneDirector frameRef={frameRef} frame={frame} isPlaying={isPlaying} />
      <Sparkles count={80} scale={[24, 8, 24]} size={1.6} speed={0.18} color="#c4e8c9" opacity={0.45} />
      <ContactShadows position={[0, -0.1, 0]} opacity={0.42} scale={24} blur={2.8} far={8} resolution={256} />
    </>
  );
}

function AdaptivePerformance() {
  const setDpr = useThree((state) => state.setDpr);
  return (
    <PerformanceMonitor
      flipflops={3}
      onDecline={() => setDpr(1)}
      onIncline={() => setDpr(1.35)}
    />
  );
}

export function CinematicScene({ frameRef, frame, isPlaying }: CinematicSceneProps) {
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const query = window.matchMedia('(max-width: 768px)');
    const update = () => setIsMobile(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  return (
    <SceneErrorBoundary>
    <div className="absolute inset-0" data-testid="cinematic-3d-stage">
      <Canvas
        frameloop={isPlaying ? 'always' : 'demand'}
        shadows
        dpr={isMobile ? [1, 1.15] : [1, 1.5]}
        camera={{ position: [0, 4.3, 11.8], fov: 44, near: 0.1, far: 100 }}
        gl={{ antialias: true, powerPreference: 'high-performance', alpha: false }}
        onCreated={({ gl, scene }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.12;
          gl.outputColorSpace = THREE.SRGBColorSpace;
          scene.background = new THREE.Color('#101b19');
        }}
        fallback={<div className="flex h-full items-center justify-center bg-[#101b19] text-sm text-[#c7d7c8]">3D preview is unavailable on this browser.</div>}
      >
        <Suspense fallback={null}>
          <AdaptivePerformance />
          <ForestWorld frameRef={frameRef} frame={frame} isPlaying={isPlaying} isMobile={isMobile} />
          <EffectComposer enableNormalPass multisampling={0}>
            {!isMobile && <SSAO radius={0.16} intensity={10} />}
            <Bloom intensity={0.42} luminanceThreshold={0.82} luminanceSmoothing={0.24} mipmapBlur />
            <Vignette eskil={false} offset={0.22} darkness={0.72} />
          </EffectComposer>
        </Suspense>
      </Canvas>
    </div>
    </SceneErrorBoundary>
  );
}
