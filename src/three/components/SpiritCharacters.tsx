import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { groundHeightAt } from '../storyChoreography';
import { getForestSimBridge } from '../../wasm/forestSimBridge';
import { useForestStage } from './sceneContext';

const MOTE_COUNT = 128;

function tagInspectable(object: THREE.Object3D, key: 'boy' | 'girl' | 'star', title: string): void {
  object.traverse((child) => {
    child.userData.inspectKey = key;
    child.userData.inspectLabel = title;
  });
}

/**
 * Smooth high-detail animated Boy & Girl celestial spirits, woodland wildlife,
 * falling star + Gaussian birth beam, expanding aura rings, and WASM fireflies.
 */
export function SpiritCharacters() {
  const { textures, storyRef } = useForestStage();

  // Boy refs
  const boyGroupRef = useRef<THREE.Group>(null);
  const boyPivotRef = useRef<THREE.Group>(null);
  const boyCloakMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const boyCoreMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const boyLightRef = useRef<THREE.PointLight>(null);
  const boyShadowMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const boyLeftLegRef = useRef<THREE.Group>(null);
  const boyRightLegRef = useRef<THREE.Group>(null);
  const boyLeftArmRef = useRef<THREE.Group>(null);
  const boyRightArmRef = useRef<THREE.Group>(null);
  const boyHaloRef = useRef<THREE.Mesh>(null);

  // Girl refs
  const girlGroupRef = useRef<THREE.Group>(null);
  const girlPivotRef = useRef<THREE.Group>(null);
  const girlGownMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const girlCoreMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const girlLightRef = useRef<THREE.PointLight>(null);
  const girlShadowMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const girlLeftLegRef = useRef<THREE.Group>(null);
  const girlRightLegRef = useRef<THREE.Group>(null);
  const girlLeftArmRef = useRef<THREE.Group>(null);
  const girlRightArmRef = useRef<THREE.Group>(null);
  const girlHaloRef = useRef<THREE.Mesh>(null);
  const girlEmeraldStarRef = useRef<THREE.Group>(null);

  // Fallen Star & Effects refs
  const starGroupRef = useRef<THREE.Group>(null);
  const starLightRef = useRef<THREE.PointLight>(null);
  const beamMeshRef = useRef<THREE.Mesh>(null);
  const impactRingRef = useRef<THREE.Mesh>(null);
  const impactMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const emeraldRingRef = useRef<THREE.Mesh>(null);
  const emeraldMatRef = useRef<THREE.MeshBasicMaterial>(null);

  // Wildlife refs
  const wildlifeGroupRef = useRef<THREE.Group>(null);
  const deerGroupRef = useRef<THREE.Group>(null);
  const deerNeckRef = useRef<THREE.Group>(null);
  const rabbitRefs = useRef<(THREE.Group | null)[]>([]);
  const birdRefs = useRef<(THREE.Group | null)[]>([]);
  const birdWingRefs = useRef<{ l: THREE.Mesh | null; r: THREE.Mesh | null }[]>([
    { l: null, r: null },
    { l: null, r: null },
    { l: null, r: null },
  ]);
  const butterflyRefs = useRef<(THREE.Group | null)[]>([]);
  const butterflyWingRefs = useRef<{ l: THREE.Mesh | null; r: THREE.Mesh | null }[]>([
    { l: null, r: null },
    { l: null, r: null },
    { l: null, r: null },
    { l: null, r: null },
    { l: null, r: null },
  ]);

  // WASM Firefly Mote Attribute
  const moteGeoRef = useRef<THREE.BufferGeometry>(null);
  const moteMatRef = useRef<THREE.PointsMaterial>(null);
  const motePositions = useMemo(() => new Float32Array(MOTE_COUNT * 3), []);

  const beamUniforms = useMemo(
    () => ({
      uOpacity: { value: 0 },
      uColor: { value: new THREE.Color(0xa4dcf8) },
    }),
    []
  );

  // Smooth Lathe / Tube / Bezier geometries (zero low-poly primitives)
  const geo = useMemo(() => {
    const boyCloak = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.02, 0.72),
        new THREE.Vector2(0.18, 0.72),
        new THREE.Vector2(0.24, 0.45),
        new THREE.Vector2(0.36, 0.16),
        new THREE.Vector2(0.28, 0.14),
      ],
      32
    );
    boyCloak.computeVertexNormals();

    const boyHairLocks = [0, 1, 2, 3, 4, 5].map((i) => {
      const a = (i / 6) * Math.PI * 2;
      const c = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(a) * 0.08, 0.1, Math.sin(a) * 0.08),
        new THREE.Vector3(Math.cos(a) * 0.14, 0.21, Math.sin(a) * 0.14 - 0.02),
        new THREE.Vector3(Math.cos(a) * 0.18, 0.27, Math.sin(a) * 0.18 - 0.05),
      ]);
      const t = new THREE.TubeGeometry(c, 10, 0.032, 10, false);
      t.computeVertexNormals();
      return t;
    });

    const girlGown = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.02, 0.76),
        new THREE.Vector2(0.16, 0.76),
        new THREE.Vector2(0.24, 0.42),
        new THREE.Vector2(0.4, 0.06),
        new THREE.Vector2(0.32, 0.05),
      ],
      32
    );
    girlGown.computeVertexNormals();

    const girlBackHair = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.02, 0.28),
        new THREE.Vector2(0.16, 0.24),
        new THREE.Vector2(0.21, 0.04),
        new THREE.Vector2(0.26, -0.26),
        new THREE.Vector2(0.16, -0.34),
      ],
      28
    );
    girlBackHair.computeVertexNormals();

    // Sculpted anatomical deer torso & curved branching antlers
    const deerBody = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.02, -0.44),
        new THREE.Vector2(0.22, -0.34),
        new THREE.Vector2(0.26, -0.08),
        new THREE.Vector2(0.23, 0.22),
        new THREE.Vector2(0.27, 0.4),
        new THREE.Vector2(0.04, 0.5),
      ],
      24
    );
    deerBody.rotateZ(Math.PI / 2);
    deerBody.computeVertexNormals();

    const deerAntler = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.02, 0.14, 0.03),
        new THREE.Vector3(0.06, 0.28, 0.06),
      ]),
      10,
      0.016,
      8,
      false
    );

    // Smooth curved bird wing & butterfly wing silhouettes via Bezier Shape
    const birdShape = new THREE.Shape();
    birdShape.moveTo(0, 0);
    birdShape.quadraticCurveTo(0.14, 0.06, 0.3, 0.01);
    birdShape.quadraticCurveTo(0.16, -0.05, 0, -0.04);
    const birdWing = new THREE.ShapeGeometry(birdShape, 12);

    const bfShape = new THREE.Shape();
    bfShape.moveTo(0, 0);
    bfShape.bezierCurveTo(0.08, 0.1, 0.18, 0.08, 0.14, -0.01);
    bfShape.bezierCurveTo(0.16, -0.08, 0.06, -0.09, 0, -0.03);
    const bfWing = new THREE.ShapeGeometry(bfShape, 12);

    return {
      boyCloak,
      boyHairLocks,
      girlGown,
      girlBackHair,
      deerBody,
      deerAntler,
      birdWing,
      bfWing,
    };
  }, []);

  useEffect(() => {
    if (boyGroupRef.current) tagInspectable(boyGroupRef.current, 'boy', 'Boy Star Spirit');
    if (girlGroupRef.current) tagInspectable(girlGroupRef.current, 'girl', 'Girl Nature Spirit');
    if (starGroupRef.current) tagInspectable(starGroupRef.current, 'star', 'The Last Falling Star');
    return () => {
      geo.boyCloak.dispose();
      geo.boyHairLocks.forEach((g) => g.dispose());
      geo.girlGown.dispose();
      geo.girlBackHair.dispose();
      geo.deerBody.dispose();
      geo.deerAntler.dispose();
      geo.birdWing.dispose();
      geo.bfWing.dispose();
    };
  }, [geo]);

  useFrame((state) => {
    const story = storyRef.current;
    const t = state.clock.elapsedTime;
    const bridge = getForestSimBridge();

    // 1. Fallen Star, Birth Beam & Aura Rings
    if (starGroupRef.current) {
      starGroupRef.current.visible = story.star.visible;
      if (story.star.visible) {
        starGroupRef.current.position.set(story.star.x, story.star.y, story.star.z);
        starGroupRef.current.scale.setScalar(story.star.scale);
        if (starLightRef.current) starLightRef.current.intensity = 2.8 * story.star.scale;
      }
    }

    beamUniforms.uOpacity.value = story.star.beamStrength * 0.44;
    if (beamMeshRef.current) beamMeshRef.current.visible = story.star.beamStrength > 0.01;

    if (impactRingRef.current && impactMatRef.current) {
      if (story.star.impactStrength > 0.01) {
        impactRingRef.current.visible = true;
        impactRingRef.current.scale.setScalar(Math.max(0.2, story.star.impactRadius));
        impactMatRef.current.opacity = story.star.impactStrength * 0.55;
      } else {
        impactRingRef.current.visible = false;
      }
    }

    if (emeraldRingRef.current && emeraldMatRef.current) {
      if (story.emeraldWaveStrength > 0.01) {
        emeraldRingRef.current.visible = true;
        emeraldRingRef.current.scale.setScalar(Math.max(0.2, story.emeraldWaveRadius));
        emeraldMatRef.current.opacity = story.emeraldWaveStrength * 0.6;
      } else {
        emeraldRingRef.current.visible = false;
      }
    }

    // 2. Boy Spirit Animation
    if (boyGroupRef.current && boyPivotRef.current) {
      boyGroupRef.current.visible = story.boy.visible;
      if (story.boy.visible) {
        const by = groundHeightAt(story.boy.x, story.boy.z);
        const stride = story.boy.isWalking ? Math.sin(story.boy.walkPhase) : 0;
        const bob = story.boy.isWalking
          ? Math.abs(Math.cos(story.boy.walkPhase)) * 0.07
          : Math.sin(t * 2.2) * 0.03;
        boyGroupRef.current.position.set(story.boy.x, by, story.boy.z);
        boyGroupRef.current.rotation.y = story.boy.yaw;
        boyPivotRef.current.position.y = bob;

        const visOpacity = THREE.MathUtils.clamp(story.boy.alpha * story.boy.flicker, 0.05, 1);
        if (boyCloakMatRef.current) {
          boyCloakMatRef.current.opacity = visOpacity * 0.94;
          boyCloakMatRef.current.emissiveIntensity = 0.25 + visOpacity * 0.65;
        }
        if (boyCoreMatRef.current) boyCoreMatRef.current.opacity = visOpacity;
        if (boyLightRef.current) boyLightRef.current.intensity = 2.0 * visOpacity;
        if (boyShadowMatRef.current) boyShadowMatRef.current.opacity = 0.4 * visOpacity;

        if (boyLeftLegRef.current) boyLeftLegRef.current.rotation.x = stride * 0.55;
        if (boyRightLegRef.current) boyRightLegRef.current.rotation.x = -stride * 0.55;
        if (boyLeftArmRef.current) boyLeftArmRef.current.rotation.x = -stride * 0.42;
        if (boyRightArmRef.current) {
          boyRightArmRef.current.rotation.x =
            story.boy.reach > 0.05 ? -1.25 * story.boy.reach : stride * 0.42;
        }
        if (boyHaloRef.current) boyHaloRef.current.rotation.z = t * 1.1;
      }
    }

    // 3. Girl Spirit Animation
    if (girlGroupRef.current && girlPivotRef.current) {
      girlGroupRef.current.visible = story.girl.visible;
      if (story.girl.visible) {
        const gy = groundHeightAt(story.girl.x, story.girl.z);
        const stride = story.girl.isWalking ? Math.sin(story.girl.walkPhase) : 0;
        const bob = story.girl.isWalking
          ? Math.abs(Math.cos(story.girl.walkPhase)) * 0.06
          : Math.sin(t * 2.0) * 0.03;

        girlGroupRef.current.position.set(story.girl.x, gy, story.girl.z);
        girlGroupRef.current.rotation.y = story.girl.yaw;

        if (girlGownMatRef.current) {
          girlGownMatRef.current.opacity = story.girl.alpha * 0.96;
          girlGownMatRef.current.emissiveIntensity = 0.3 + story.girl.glow * 0.85;
        }
        if (girlCoreMatRef.current) girlCoreMatRef.current.opacity = story.girl.alpha;
        if (girlLightRef.current) {
          girlLightRef.current.intensity = (1.4 + story.girl.glow * 1.6) * story.girl.alpha;
        }
        if (girlShadowMatRef.current) {
          girlShadowMatRef.current.opacity =
            Math.max(0.12, 0.42 - story.girl.lift * 0.08) * story.girl.alpha;
        }

        if (story.girl.pose === 'reclining') {
          girlPivotRef.current.position.set(0, 0.16, 0);
          girlPivotRef.current.rotation.set(-Math.PI * 0.38, 0, 0.15);
          if (girlLeftArmRef.current) girlLeftArmRef.current.rotation.set(-0.4, 0, 0.3);
          if (girlRightArmRef.current) girlRightArmRef.current.rotation.set(-0.4, 0, -0.3);
        } else {
          girlPivotRef.current.position.set(0, story.girl.lift + bob, 0);
          girlPivotRef.current.rotation.set(0, 0, 0);
          if (girlLeftLegRef.current) girlLeftLegRef.current.rotation.x = stride * 0.45;
          if (girlRightLegRef.current) girlRightLegRef.current.rotation.x = -stride * 0.45;

          if (story.girl.armsOut) {
            if (girlLeftArmRef.current) girlLeftArmRef.current.rotation.set(0, 0, -1.15);
            if (girlRightArmRef.current) girlRightArmRef.current.rotation.set(0, 0, 1.15);
          } else if (story.girl.greenStarStrength > 0.05) {
            if (girlLeftArmRef.current) girlLeftArmRef.current.rotation.set(-1.35, 0, -0.35);
            if (girlRightArmRef.current) girlRightArmRef.current.rotation.set(0.2, 0, 0.1);
          } else {
            if (girlLeftArmRef.current) girlLeftArmRef.current.rotation.set(-stride * 0.35, 0, 0.12);
            if (girlRightArmRef.current) girlRightArmRef.current.rotation.set(stride * 0.35, 0, -0.12);
          }
        }

        if (girlEmeraldStarRef.current) {
          girlEmeraldStarRef.current.visible = story.girl.greenStarStrength > 0.05;
          girlEmeraldStarRef.current.scale.setScalar(Math.max(0.01, story.girl.greenStarStrength));
          girlEmeraldStarRef.current.rotation.y = t * 2.2;
        }
        if (girlHaloRef.current) girlHaloRef.current.rotation.z = -t * 0.9;
      }
    }

    // 4. Woodland Wildlife
    if (wildlifeGroupRef.current) {
      wildlifeGroupRef.current.visible = story.wildlifeProgress > 0.02;
      if (wildlifeGroupRef.current.visible) {
        const wScale = THREE.MathUtils.clamp(story.wildlifeProgress, 0.01, 1);
        if (deerGroupRef.current) deerGroupRef.current.scale.setScalar(wScale);
        if (deerNeckRef.current) deerNeckRef.current.rotation.z = Math.sin(t * 1.4) * 0.14;

        const rCoords: readonly [number, number][] = [
          [-5.1, 2.5],
          [3.6, 2.7],
        ];
        rabbitRefs.current.forEach((r, i) => {
          if (!r) return;
          r.scale.setScalar(wScale);
          const hop = Math.max(0, Math.sin(t * 3.6 + i * 1.9));
          r.position.y = groundHeightAt(rCoords[i][0], rCoords[i][1]) + hop * 0.28;
        });

        birdRefs.current.forEach((b, i) => {
          if (!b) return;
          const phase = i * 2.1;
          const angle = t * 0.55 + phase;
          b.position.set(
            Math.cos(angle) * 6.8,
            4.8 + Math.sin(t * 1.6 + phase) * 0.45,
            Math.sin(angle) * 4.5 - 2.2
          );
          b.rotation.y = -angle;
          const flap = Math.sin(t * 9.0 + phase) * 0.55;
          const wings = birdWingRefs.current[i];
          if (wings?.l) wings.l.rotation.z = -flap;
          if (wings?.r) wings.r.rotation.z = flap;
        });

        butterflyRefs.current.forEach((bf, i) => {
          if (!bf) return;
          const phase = i * 1.3;
          const a = t * 0.9 + phase;
          bf.position.set(
            Math.cos(a) * (3.2 + phase * 0.6),
            0.95 + Math.sin(t * 2.5 + phase) * 0.35,
            1.5 + Math.sin(a * 1.4) * 2.4
          );
          bf.rotation.y = -a;
          const flap = Math.sin(t * 14.0 + phase) * 0.72;
          const wings = butterflyWingRefs.current[i];
          if (wings?.l) wings.l.rotation.z = -flap;
          if (wings?.r) wings.r.rotation.z = flap;
        });
      }
    }

    // 5. WASM Typed-Array Firefly Particle Simulation
    const burstStrength = story.boy.dissolveProgress > 0 ? 1 - story.boy.dissolveProgress : 0;
    const wasmMotes = bridge.updateMotePositions(
      MOTE_COUNT,
      t,
      story.boy.x,
      story.boy.z,
      burstStrength
    );
    const posAttr = moteGeoRef.current?.attributes.position as THREE.BufferAttribute | undefined;
    if (posAttr) {
      (posAttr.array as Float32Array).set(wasmMotes);
      posAttr.needsUpdate = true;
    }
    if (moteMatRef.current) {
      moteMatRef.current.opacity = Math.max(
        0.15,
        story.backdropReveal * (0.35 + story.natureRadiance * 0.55)
      );
    }
  });

  const butterflyColors = ['#b2a0ec', '#f2e4ac', '#6ab29c', '#c48aac', '#a4dcf8'];

  return (
    <>
      {/* Boy Star Spirit */}
      <group ref={boyGroupRef}>
        <group ref={boyPivotRef}>
          <mesh geometry={geo.boyCloak} position={[0, 0.08, 0]} castShadow>
            <meshPhysicalMaterial
              ref={boyCloakMatRef}
              color="#76b8f2"
              emissive="#3b84d8"
              emissiveIntensity={0.72}
              normalMap={textures.clothNormal}
              roughnessMap={textures.clothRoughness}
              roughness={0.55}
              metalness={0.04}
              sheen={0.85}
              sheenRoughness={0.35}
              sheenColor="#daf0ff"
              clearcoat={0.2}
              transparent
              opacity={0.94}
            />
          </mesh>
          <mesh position={[0, 0.62, 0]}>
            <cylinderGeometry args={[0.13, 0.18, 0.48, 24]} />
            <meshStandardMaterial
              ref={boyCoreMatRef}
              color="#f4f8ff"
              emissive="#a4dcf8"
              emissiveIntensity={0.95}
              roughness={0.28}
              metalness={0.1}
              transparent
              opacity={0.98}
            />
          </mesh>
          <mesh position={[0, 0.84, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.16, 0.035, 16, 32]} />
            <meshStandardMaterial
              color="#f4f8ff"
              emissive="#a4dcf8"
              emissiveIntensity={0.95}
              roughness={0.28}
            />
          </mesh>

          <group position={[0, 1.03, 0]}>
            <mesh castShadow>
              <sphereGeometry args={[0.19, 28, 22]} />
              <meshStandardMaterial
                color="#f4f8ff"
                emissive="#86c2f0"
                emissiveIntensity={0.38}
                roughness={0.34}
              />
            </mesh>
            {geo.boyHairLocks.map((lockGeo, idx) => (
              <mesh key={idx} geometry={lockGeo}>
                <meshStandardMaterial
                  color="#5c96e6"
                  emissive="#2a5cb0"
                  emissiveIntensity={0.55}
                  roughness={0.58}
                />
              </mesh>
            ))}
            <mesh position={[-0.065, 0.01, 0.175]}>
              <sphereGeometry args={[0.026, 12, 10]} />
              <meshBasicMaterial color="#102860" />
            </mesh>
            <mesh position={[0.065, 0.01, 0.175]}>
              <sphereGeometry args={[0.026, 12, 10]} />
              <meshBasicMaterial color="#102860" />
            </mesh>
          </group>

          <group ref={boyLeftLegRef} position={[-0.08, 0.36, 0]}>
            <mesh position={[0, -0.18, 0]}>
              <capsuleGeometry args={[0.045, 0.2, 10, 14]} />
              <meshStandardMaterial color="#f4f8ff" emissive="#a4dcf8" emissiveIntensity={0.8} roughness={0.3} />
            </mesh>
          </group>
          <group ref={boyRightLegRef} position={[0.08, 0.36, 0]}>
            <mesh position={[0, -0.18, 0]}>
              <capsuleGeometry args={[0.045, 0.2, 10, 14]} />
              <meshStandardMaterial color="#f4f8ff" emissive="#a4dcf8" emissiveIntensity={0.8} roughness={0.3} />
            </mesh>
          </group>

          <group ref={boyLeftArmRef} position={[-0.2, 0.78, 0]}>
            <mesh position={[0, -0.16, 0]}>
              <capsuleGeometry args={[0.036, 0.24, 10, 14]} />
              <meshStandardMaterial color="#f4f8ff" emissive="#a4dcf8" emissiveIntensity={0.8} roughness={0.3} />
            </mesh>
          </group>
          <group ref={boyRightArmRef} position={[0.2, 0.78, 0]}>
            <mesh position={[0, -0.16, 0]}>
              <capsuleGeometry args={[0.036, 0.24, 10, 14]} />
              <meshStandardMaterial color="#f4f8ff" emissive="#a4dcf8" emissiveIntensity={0.8} roughness={0.3} />
            </mesh>
          </group>

          <mesh ref={boyHaloRef} position={[0, 0.85, 0]} rotation={[Math.PI * 0.42, 0, 0]}>
            <torusGeometry args={[0.55, 0.014, 14, 48]} />
            <meshBasicMaterial color={[1.4, 1.3, 0.9]} toneMapped={false} transparent opacity={0.8} />
          </mesh>
        </group>

        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <planeGeometry args={[1.4, 1.4]} />
          <meshBasicMaterial
            ref={boyShadowMatRef}
            map={textures.contactShadow}
            transparent
            depthWrite={false}
            opacity={0.42}
          />
        </mesh>
        <mesh layers={1} position={[0, 0.75, 0]}>
          <cylinderGeometry args={[0.45, 0.45, 1.5, 14]} />
          <meshBasicMaterial visible={false} />
        </mesh>
        <pointLight ref={boyLightRef} color="#a4dcf8" intensity={1.8} distance={9} decay={1.8} position={[0, 1.1, 0]} />
      </group>

      {/* Girl Nature Spirit */}
      <group ref={girlGroupRef}>
        <group ref={girlPivotRef}>
          <mesh geometry={geo.girlGown} position={[0, 0.05, 0]} castShadow>
            <meshPhysicalMaterial
              ref={girlGownMatRef}
              color="#3ba88d"
              emissive="#1d6c5d"
              emissiveIntensity={0.62}
              normalMap={textures.clothNormal}
              roughnessMap={textures.clothRoughness}
              roughness={0.56}
              metalness={0.04}
              sheen={0.88}
              sheenRoughness={0.32}
              sheenColor="#a6f7d6"
              clearcoat={0.2}
              transparent
              opacity={0.96}
            />
          </mesh>
          <mesh position={[0, 0.54, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.18, 0.026, 14, 36]} />
            <meshStandardMaterial color="#f2e4ac" emissive="#e2c766" emissiveIntensity={0.8} roughness={0.25} metalness={0.55} />
          </mesh>

          <group position={[0, 1.01, 0]}>
            <mesh castShadow>
              <sphereGeometry args={[0.18, 28, 22]} />
              <meshStandardMaterial
                ref={girlCoreMatRef}
                color="#f4f8ff"
                emissive="#7bd4be"
                emissiveIntensity={0.36}
                roughness={0.34}
                transparent
                opacity={0.98}
              />
            </mesh>
            <mesh position={[0, 0.03, 0]}>
              <sphereGeometry args={[0.2, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
              <meshStandardMaterial color="#6ab29c" emissive="#2f886b" emissiveIntensity={0.55} roughness={0.48} />
            </mesh>
            <mesh geometry={geo.girlBackHair} position={[0, -0.04, -0.07]} rotation={[0.2, 0, 0]}>
              <meshStandardMaterial color="#6ab29c" emissive="#2f886b" emissiveIntensity={0.55} roughness={0.48} />
            </mesh>
            <mesh position={[0, 0.15, 0]} rotation={[Math.PI * 0.45, 0, 0]}>
              <torusGeometry args={[0.175, 0.024, 14, 36]} />
              <meshStandardMaterial color="#6ab29c" emissive="#2f886b" emissiveIntensity={0.55} roughness={0.45} />
            </mesh>
            <mesh position={[0, 0.21, 0.14]}>
              <sphereGeometry args={[0.045, 14, 12]} />
              <meshStandardMaterial color="#f2e4ac" emissive="#e2c766" emissiveIntensity={0.95} roughness={0.25} />
            </mesh>
            <mesh position={[-0.06, 0, 0.165]}>
              <sphereGeometry args={[0.025, 12, 10]} />
              <meshBasicMaterial color="#1b6d55" />
            </mesh>
            <mesh position={[0.06, 0, 0.165]}>
              <sphereGeometry args={[0.025, 12, 10]} />
              <meshBasicMaterial color="#1b6d55" />
            </mesh>
          </group>

          <group ref={girlLeftLegRef} position={[-0.075, 0.3, 0]}>
            <mesh position={[0, -0.14, 0]}>
              <capsuleGeometry args={[0.04, 0.18, 10, 14]} />
              <meshStandardMaterial color="#6ab29c" emissive="#2f886b" emissiveIntensity={0.5} roughness={0.45} />
            </mesh>
          </group>
          <group ref={girlRightLegRef} position={[0.075, 0.3, 0]}>
            <mesh position={[0, -0.14, 0]}>
              <capsuleGeometry args={[0.04, 0.18, 10, 14]} />
              <meshStandardMaterial color="#6ab29c" emissive="#2f886b" emissiveIntensity={0.5} roughness={0.45} />
            </mesh>
          </group>

          <group ref={girlLeftArmRef} position={[-0.18, 0.76, 0]}>
            <mesh position={[0, -0.15, 0]}>
              <capsuleGeometry args={[0.034, 0.24, 10, 14]} />
              <meshStandardMaterial color="#f4f8ff" emissive="#8be2ce" emissiveIntensity={0.75} roughness={0.3} />
            </mesh>
          </group>
          <group ref={girlRightArmRef} position={[0.18, 0.76, 0]}>
            <mesh position={[0, -0.15, 0]}>
              <capsuleGeometry args={[0.034, 0.24, 10, 14]} />
              <meshStandardMaterial color="#f4f8ff" emissive="#8be2ce" emissiveIntensity={0.75} roughness={0.3} />
            </mesh>
          </group>

          {/* Emerald Star Held Aloft */}
          <group ref={girlEmeraldStarRef} position={[-0.34, 1.38, 0.14]} visible={false}>
            <mesh>
              <sphereGeometry args={[0.11, 20, 16]} />
              <meshBasicMaterial color={[0.6, 1.9, 1.25]} toneMapped={false} />
            </mesh>
            <sprite scale={[0.9, 0.9, 1]}>
              <spriteMaterial
                map={textures.starGlow}
                color="#7cf5b6"
                transparent
                depthWrite={false}
                blending={THREE.AdditiveBlending}
              />
            </sprite>
          </group>

          <mesh ref={girlHaloRef} position={[0, 0.85, 0]} rotation={[Math.PI * 0.42, 0, 0]}>
            <torusGeometry args={[0.58, 0.015, 14, 48]} />
            <meshBasicMaterial color={[0.65, 1.35, 1.0]} toneMapped={false} transparent opacity={0.75} />
          </mesh>
        </group>

        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <planeGeometry args={[1.4, 1.4]} />
          <meshBasicMaterial
            ref={girlShadowMatRef}
            map={textures.contactShadow}
            transparent
            depthWrite={false}
            opacity={0.42}
          />
        </mesh>
        <mesh layers={1} position={[0, 0.75, 0]}>
          <cylinderGeometry args={[0.45, 0.45, 1.5, 14]} />
          <meshBasicMaterial visible={false} />
        </mesh>
        <pointLight ref={girlLightRef} color="#7be0be" intensity={1.6} distance={9} decay={1.8} position={[0, 1.1, 0]} />
      </group>

      {/* Fallen Star & Astral Birth Beam */}
      <group ref={starGroupRef}>
        <mesh>
          <sphereGeometry args={[0.15, 20, 16]} />
          <meshBasicMaterial color={[2.2, 2.35, 2.8]} fog={false} toneMapped={false} />
        </mesh>
        <sprite scale={[2.6, 2.6, 1]}>
          <spriteMaterial
            map={textures.starGlow}
            color="#bce6ff"
            transparent
            opacity={0.98}
            depthWrite={false}
            fog={false}
            blending={THREE.AdditiveBlending}
          />
        </sprite>
        <pointLight ref={starLightRef} color="#ffeaa6" intensity={2.5} distance={16} decay={1.7} />
        <mesh layers={1}>
          <sphereGeometry args={[0.65, 14, 10]} />
          <meshBasicMaterial visible={false} />
        </mesh>
      </group>

      <mesh ref={beamMeshRef} position={[-4.2, 3.25, 1.6]}>
        <cylinderGeometry args={[0.28, 0.72, 6.8, 32, 1, true]} />
        <shaderMaterial
          uniforms={beamUniforms}
          transparent
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          vertexShader={`
            varying vec2 vUv;
            varying vec3 vViewNormal;
            varying vec3 vViewDir;
            void main() {
              vUv = uv;
              vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
              vViewNormal = normalize(normalMatrix * normal);
              vViewDir = normalize(-mvPos.xyz);
              gl_Position = projectionMatrix * mvPos;
            }
          `}
          fragmentShader={`
            uniform float uOpacity;
            uniform vec3 uColor;
            varying vec2 vUv;
            varying vec3 vViewNormal;
            varying vec3 vViewDir;
            void main() {
              float rim = pow(abs(dot(normalize(vViewNormal), normalize(vViewDir))), 1.6);
              float vertical = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.18, vUv.y);
              gl_FragColor = vec4(uColor, uOpacity * rim * vertical);
            }
          `}
        />
      </mesh>

      <mesh ref={impactRingRef} rotation={[-Math.PI / 2, 0, 0]} position={[-4.2, 0.06, 1.6]}>
        <ringGeometry args={[0.84, 1.0, 64]} />
        <meshBasicMaterial
          ref={impactMatRef}
          color="#a4dcf8"
          transparent
          opacity={0}
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      <mesh ref={emeraldRingRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.09, 1.8]}>
        <ringGeometry args={[0.86, 1.0, 64]} />
        <meshBasicMaterial
          ref={emeraldMatRef}
          color="#6ab29c"
          transparent
          opacity={0}
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Woodland Wildlife (Smooth Deer, Rabbits, Curved-Wing Birds & Butterflies) */}
      <group ref={wildlifeGroupRef}>
        <group
          ref={deerGroupRef}
          position={[4.35, groundHeightAt(4.35, 1.45), 1.45]}
          rotation={[0, -0.35, 0]}
        >
          <mesh geometry={geo.deerBody} position={[0, 0.62, 0]} castShadow>
            <meshStandardMaterial color="#9caecc" roughness={0.62} />
          </mesh>
          {(
            [
              [-0.24, -0.1],
              [-0.24, 0.1],
              [0.24, -0.1],
              [0.24, 0.1],
            ] as const
          ).map(([lx, lz], i) => (
            <mesh key={i} position={[lx, 0.29, lz]} castShadow>
              <capsuleGeometry args={[0.03, 0.52, 8, 12]} />
              <meshStandardMaterial color="#9caecc" roughness={0.62} />
            </mesh>
          ))}
          <group ref={deerNeckRef} position={[-0.28, 0.72, 0]}>
            <mesh position={[-0.08, 0.18, 0]} rotation={[0, 0, 0.35]}>
              <capsuleGeometry args={[0.07, 0.32, 10, 14]} />
              <meshStandardMaterial color="#9caecc" roughness={0.62} />
            </mesh>
            <mesh position={[-0.2, 0.38, 0]} scale={[1.3, 0.85, 0.85]}>
              <sphereGeometry args={[0.11, 20, 16]} />
              <meshStandardMaterial color="#9caecc" roughness={0.62} />
            </mesh>
            <mesh geometry={geo.deerAntler} position={[-0.16, 0.45, -0.05]}>
              <meshStandardMaterial color="#f2e4ac" emissive="#7a6c30" emissiveIntensity={0.45} roughness={0.35} />
            </mesh>
            <mesh geometry={geo.deerAntler} position={[-0.16, 0.45, 0.05]} scale={[1, 1, -1]}>
              <meshStandardMaterial color="#f2e4ac" emissive="#7a6c30" emissiveIntensity={0.45} roughness={0.35} />
            </mesh>
          </group>
        </group>

        {(
          [
            [-5.1, 2.5],
            [3.6, 2.7],
          ] as const
        ).map(([rx, rz], i) => (
          <group
            key={i}
            ref={(el) => {
              rabbitRefs.current[i] = el;
            }}
            position={[rx, groundHeightAt(rx, rz), rz]}
          >
            <mesh position={[0, 0.14, 0]} scale={[1.25, 0.85, 0.9]}>
              <sphereGeometry args={[0.16, 20, 16]} />
              <meshStandardMaterial color="#e6eeff" roughness={0.6} />
            </mesh>
            <mesh position={[0.14, 0.24, 0]}>
              <sphereGeometry args={[0.1, 18, 14]} />
              <meshStandardMaterial color="#e6eeff" roughness={0.6} />
            </mesh>
            <mesh position={[0.12, 0.39, -0.04]}>
              <capsuleGeometry args={[0.022, 0.14, 8, 12]} />
              <meshStandardMaterial color="#e6eeff" roughness={0.6} />
            </mesh>
            <mesh position={[0.12, 0.39, 0.04]}>
              <capsuleGeometry args={[0.022, 0.14, 8, 12]} />
              <meshStandardMaterial color="#e6eeff" roughness={0.6} />
            </mesh>
          </group>
        ))}

        {[0, 1, 2].map((i) => (
          <group
            key={i}
            ref={(el) => {
              birdRefs.current[i] = el;
            }}
          >
            <mesh
              ref={(el) => {
                birdWingRefs.current[i].l = el;
              }}
              geometry={geo.birdWing}
              scale={[-1, 1, 1]}
            >
              <meshBasicMaterial color="#a4dcf8" side={THREE.DoubleSide} />
            </mesh>
            <mesh
              ref={(el) => {
                birdWingRefs.current[i].r = el;
              }}
              geometry={geo.birdWing}
            >
              <meshBasicMaterial color="#a4dcf8" side={THREE.DoubleSide} />
            </mesh>
          </group>
        ))}

        {butterflyColors.map((col, i) => (
          <group
            key={i}
            ref={(el) => {
              butterflyRefs.current[i] = el;
            }}
          >
            <mesh
              ref={(el) => {
                butterflyWingRefs.current[i].l = el;
              }}
              geometry={geo.bfWing}
              scale={[-1, 1, 1]}
            >
              <meshBasicMaterial color={col} side={THREE.DoubleSide} />
            </mesh>
            <mesh
              ref={(el) => {
                butterflyWingRefs.current[i].r = el;
              }}
              geometry={geo.bfWing}
            >
              <meshBasicMaterial color={col} side={THREE.DoubleSide} />
            </mesh>
          </group>
        ))}
      </group>

      {/* WASM-Simulated Floating Fireflies & Spirit Motes */}
      <points>
        <bufferGeometry ref={moteGeoRef}>
          <bufferAttribute attach="attributes-position" args={[motePositions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          ref={moteMatRef}
          size={0.34}
          map={textures.starGlow}
          color="#f2e4ac"
          transparent
          opacity={0.72}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </>
  );
}
