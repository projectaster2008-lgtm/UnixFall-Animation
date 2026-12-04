import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import {
  HERO_TREES,
  HeroTreeSpec,
  MEADOW_FLOWERS,
  POND_CENTER_X,
  POND_CENTER_Z,
  POND_RADIUS_X,
  POND_RADIUS_Z,
  groundHeightAt,
} from '../storyChoreography';
import { getForestSimBridge } from '../../wasm/forestSimBridge';
import { useForestStage } from './sceneContext';

function tagInspectable(object: THREE.Object3D, key: 'trees' | 'pond', title: string): void {
  object.traverse((child) => {
    child.userData.inspectKey = key;
    child.userData.inspectLabel = title;
  });
}

const _treeDark = new THREE.Color(0x3a4158);
const _treeAwake = new THREE.Color(0x6e5e74);
const _tmpColor = new THREE.Color();

/**
 * High-detail procedural forest environment:
 * - WASM-generated smooth terrain & smooth sculpted mountain foothills
 * - Smooth flared-trunk + TubeGeometry bough hero trees with WASM-smoothed canopies
 * - InstancedMesh outer evergreen grove, mossy boulders, river cobbles & blossoms
 * - Physical clearcoat moonlit pond with animated wave ripples & spirit reflection glow
 */
export function ForestEnvironment() {
  const { textures, storyRef, wasmRevision } = useForestStage();

  const terrainMeshRef = useRef<THREE.Mesh>(null);
  const terrainMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const ridgeMeshRef = useRef<THREE.Mesh>(null);
  const groveGroupRef = useRef<THREE.Group>(null);
  const pondGroupRef = useRef<THREE.Group>(null);

  const heroTreeRefs = useRef<(THREE.Group | null)[]>([]);
  const heroCanopyRefs = useRef<(THREE.Group | null)[]>([]);
  const heroTrunkMats = useRef<THREE.MeshStandardMaterial[]>([]);
  const heroMoteRefs = useRef<(THREE.Mesh | null)[]>([]);

  const stemInstRef = useRef<THREE.InstancedMesh>(null);
  const petalInstRef = useRef<THREE.InstancedMesh>(null);
  const centerInstRef = useRef<THREE.InstancedMesh>(null);

  const groveTrunksRef = useRef<THREE.InstancedMesh>(null);
  const groveCrownsRef = useRef<THREE.InstancedMesh>(null);
  const bouldersRef = useRef<THREE.InstancedMesh>(null);
  const shoreStonesRef = useRef<THREE.InstancedMesh>(null);

  // 1. High-resolution terrain heightfield & normals from WASM typed arrays
  const terrainGeo = useMemo(() => {
    const segs = 64;
    const size = 90;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const bridge = getForestSimBridge();
    const { positions, normals } = bridge.generateTerrain(segs, size);
    const posAttr = geo.attributes.position as THREE.BufferAttribute;
    const normAttr = geo.attributes.normal as THREE.BufferAttribute;
    (posAttr.array as Float32Array).set(positions);
    (normAttr.array as Float32Array).set(normals);
    posAttr.needsUpdate = true;
    normAttr.needsUpdate = true;
    geo.computeBoundingSphere();
    return geo;
  }, [wasmRevision]);

  // 2. Smooth organic horizon mountain ridge (zero faceted cones)
  const ridgeGeo = useMemo(() => {
    const geo = new THREE.CylinderGeometry(46, 56, 13, 96, 10, true);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const angle = Math.atan2(z, x);
      const hNorm = (y + 6.5) / 13;
      const peak =
        Math.sin(angle * 5 + 0.4) * 2.4 +
        Math.cos(angle * 9 - 1.1) * 1.3 +
        Math.sin(angle * 15 + 2.0) * 0.55;
      const radialSlope = (1 - hNorm) * 6.5;
      const dirX = Math.cos(angle);
      const dirZ = Math.sin(angle);
      const dist = Math.hypot(x, z) + radialSlope;
      pos.setXYZ(i, dirX * dist, y + hNorm * (peak + 2.5) - 1.2, dirZ * dist);
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  // 3. Shared smooth PBR materials & WASM-smoothed geometries for instanced rocks/trees/flora
  const assets = useMemo(() => {
    const bridge = getForestSimBridge();

    // Smooth curved pine trunk & tiered pine bough skirt (22 radial segments)
    const pineTrunkGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.36, 0),
        new THREE.Vector2(0.24, 1.4),
        new THREE.Vector2(0.14, 3.8),
        new THREE.Vector2(0.06, 4.6),
      ],
      18
    );

    const pineCrownGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.02, 7.6),
        new THREE.Vector2(0.65, 6.2),
        new THREE.Vector2(1.15, 5.2),
        new THREE.Vector2(0.68, 5.0),
        new THREE.Vector2(1.48, 3.9),
        new THREE.Vector2(0.88, 3.7),
        new THREE.Vector2(1.85, 2.5),
        new THREE.Vector2(0.22, 2.3),
      ],
      22
    );
    pineCrownGeo.computeVertexNormals();

    // Smooth organic boulder sculpted via WASM FBM deformation (no flat dodecahedrons)
    const boulderGeo = new THREE.SphereGeometry(0.85, 22, 16);
    bridge.deformOrganicMesh(
      boulderGeo.attributes.position.array as Float32Array,
      3.7,
      0.24,
      2.3
    );
    boulderGeo.computeVertexNormals();

    // Smooth river cobbles around the pond
    const shoreStoneGeo = new THREE.SphereGeometry(0.24, 18, 12);
    bridge.deformOrganicMesh(
      shoreStoneGeo.attributes.position.array as Float32Array,
      8.1,
      0.18,
      4.5
    );
    shoreStoneGeo.scale(1.3, 0.48, 1.0);
    shoreStoneGeo.computeVertexNormals();

    // High-detail smooth canopy lobes sculpted in WASM
    const canopyLobeGeo = new THREE.SphereGeometry(1, 24, 18);
    bridge.deformOrganicMesh(
      canopyLobeGeo.attributes.position.array as Float32Array,
      1.9,
      0.16,
      2.8
    );
    canopyLobeGeo.computeVertexNormals();

    // Delicate smooth cupped blossom (LatheGeometry with curved petals)
    const flowerStemGeo = new THREE.CylinderGeometry(0.011, 0.016, 0.22, 10);
    flowerStemGeo.translate(0, 0.11, 0);

    const flowerCupGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.012, 0.19),
        new THREE.Vector2(0.055, 0.215),
        new THREE.Vector2(0.095, 0.255),
        new THREE.Vector2(0.088, 0.275),
      ],
      18
    );
    flowerCupGeo.computeVertexNormals();

    const flowerCenterGeo = new THREE.SphereGeometry(0.032, 12, 10);
    flowerCenterGeo.translate(0, 0.235, 0);

    return {
      pineTrunkGeo,
      pineCrownGeo,
      boulderGeo,
      shoreStoneGeo,
      canopyLobeGeo,
      flowerStemGeo,
      flowerCupGeo,
      flowerCenterGeo,
    };
  }, [wasmRevision]);

  // 4. Hero tree flared trunks & curved TubeGeometry boughs
  const heroTreeData = useMemo(() => {
    return HERO_TREES.map((spec: HeroTreeSpec) => {
      const h = spec.height;
      const r = spec.radius;
      const trunkGeo = new THREE.LatheGeometry(
        [
          new THREE.Vector2(r * 1.48, 0),
          new THREE.Vector2(r * 1.05, h * 0.12),
          new THREE.Vector2(r * 0.78, h * 0.42),
          new THREE.Vector2(r * 0.56, h * 0.7),
          new THREE.Vector2(r * 0.3, h * 0.9),
          new THREE.Vector2(0.04, h * 0.95),
        ],
        24
      );
      trunkGeo.computeVertexNormals();

      const boughs = [0, 1, 2].map((b) => {
        const angle = (b * Math.PI * 2) / 3 + spec.id;
        const start = new THREE.Vector3(0, h * (0.52 + b * 0.09), 0);
        const mid = new THREE.Vector3(
          Math.cos(angle) * r * 1.4,
          h * (0.66 + b * 0.08),
          Math.sin(angle) * r * 1.4
        );
        const end = new THREE.Vector3(
          Math.cos(angle) * r * 2.5,
          h * (0.76 + b * 0.07),
          Math.sin(angle) * r * 2.5
        );
        const curve = new THREE.CatmullRomCurve3([start, mid, end]);
        const geo = new THREE.TubeGeometry(curve, 14, r * 0.24, 12, false);
        geo.computeVertexNormals();
        return geo;
      });

      const lobes: readonly [number, number, number, number, string][] = [
        [-r * 2.1, -0.18, 0.24, r * 2.35, '#297268'],
        [r * 2.1, -0.08, -0.2, r * 2.25, '#2c7c71'],
        [0, 0.46, 0.1, r * 3.05, '#3b967e'],
        [0, 1.05, -0.15, r * 2.1, '#5fb896'],
      ];

      return { spec, gy: groundHeightAt(spec.x, spec.z) - 0.04, trunkGeo, boughs, lobes };
    });
  }, []);

  // 5. Moonlit Pond Physical Material with animated ripples & moon/spirit glow shader extension
  const pondUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uRadiance: { value: 0 },
      uSpiritPos: { value: new THREE.Vector3(-4.2, 0.8, 1.6) },
      uSpiritStrength: { value: 0 },
    }),
    []
  );

  const pondMaterial = useMemo(() => {
    const mat = new THREE.MeshPhysicalMaterial({
      color: 0x1a427a,
      normalMap: textures.pondNormal,
      normalScale: new THREE.Vector2(0.36, 0.36),
      roughnessMap: textures.pondRoughness,
      roughness: 0.08,
      metalness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      ior: 1.333,
      reflectivity: 0.94,
      envMapIntensity: 2.0,
    });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = pondUniforms.uTime;
      shader.uniforms.uRadiance = pondUniforms.uRadiance;
      shader.uniforms.uSpiritPos = pondUniforms.uSpiritPos;
      shader.uniforms.uSpiritStrength = pondUniforms.uSpiritStrength;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vPondWorldPos;
          uniform float uTime;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float wave = sin(position.x * 2.8 + uTime * 1.9) * 0.014 + cos(position.y * 3.4 - uTime * 1.5) * 0.011;
          transformed.z += wave;
          vPondWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vPondWorldPos;
          uniform float uTime;
          uniform float uRadiance;
          uniform vec3 uSpiritPos;
          uniform float uSpiritStrength;`
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          float moonDist = abs(vPondWorldPos.x - 1.6) + abs(vPondWorldPos.z + 2.8) * 0.55;
          float shimmer = 0.45 + 0.55 * sin(vPondWorldPos.z * 8.5 + uTime * 2.8);
          float moonBand = smoothstep(1.6, 0.15, moonDist) * shimmer;
          float spiritDist = distance(vPondWorldPos.xz, vec2(uSpiritPos.x, vPondWorldPos.z + (uSpiritPos.z - vPondWorldPos.z) * 0.15));
          float spiritGlow = smoothstep(3.0, 0.35, spiritDist) * uSpiritStrength * (0.4 + 0.3 * shimmer);
          totalEmissiveRadiance += vec3(0.32, 0.54, 0.86) * moonBand * 0.34;
          totalEmissiveRadiance += vec3(0.28, 0.72, 0.68) * spiritGlow * (0.45 + uRadiance * 0.45);`
        );
    };
    return mat;
  }, [textures, pondUniforms]);

  // 6. Populate static InstancedMesh buffers + upload flower specs to WASM linear memory
  useEffect(() => {
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();

    if (groveTrunksRef.current && groveCrownsRef.current) {
      for (let i = 0; i < 36; i++) {
        // Fan pine grove around west, north, and east amphitheater (+ far south flank),
        // keeping the southern camera corridor (z > 6, |x| < 10) completely unobstructed.
        const arc = -Math.PI * 0.12 + (i / 35) * Math.PI * 1.24;
        const radius = 15.8 + (i % 4) * 3.1;
        const x = Math.cos(arc) * radius;
        const z = -Math.sin(arc) * radius * 0.88 + 1.2;
        const y = groundHeightAt(x, z) - 0.14;
        const scale = 0.88 + (i % 5) * 0.11;

        dummy.position.set(x, y, z);
        dummy.rotation.set(0, i * 1.1, 0);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        groveTrunksRef.current.setMatrixAt(i, dummy.matrix);
        groveCrownsRef.current.setMatrixAt(i, dummy.matrix);

        tint.setHSL(0.48 + (i % 4) * 0.025, 0.38, 0.28 + (i % 4) * 0.04);
        groveCrownsRef.current.setColorAt(i, tint);
      }
      groveTrunksRef.current.instanceMatrix.needsUpdate = true;
      groveCrownsRef.current.instanceMatrix.needsUpdate = true;
      if (groveCrownsRef.current.instanceColor) groveCrownsRef.current.instanceColor.needsUpdate = true;
      groveTrunksRef.current.computeBoundingSphere();
      groveCrownsRef.current.computeBoundingSphere();
    }

    if (bouldersRef.current) {
      for (let i = 0; i < 22; i++) {
        const angle = (i / 22) * Math.PI * 2 + 0.3;
        const dist = 11.2 + (i % 3) * 1.4;
        const rx = Math.cos(angle) * dist;
        const rz = Math.sin(angle) * dist * 0.72 - 1.5;
        dummy.position.set(rx, groundHeightAt(rx, rz) + 0.08, rz);
        dummy.rotation.set(i * 0.35, i * 0.9, i * 0.2);
        dummy.scale.set(1.1 + (i % 3) * 0.35, 0.55 + (i % 2) * 0.22, 0.9 + (i % 4) * 0.28);
        dummy.updateMatrix();
        bouldersRef.current.setMatrixAt(i, dummy.matrix);
        tint.setHSL(0.58 + (i % 3) * 0.02, 0.18, 0.36 + (i % 3) * 0.06);
        bouldersRef.current.setColorAt(i, tint);
      }
      bouldersRef.current.instanceMatrix.needsUpdate = true;
      if (bouldersRef.current.instanceColor) bouldersRef.current.instanceColor.needsUpdate = true;
      bouldersRef.current.computeBoundingSphere();
    }

    if (shoreStonesRef.current) {
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2;
        dummy.position.set(
          Math.cos(a) * (POND_RADIUS_X + 0.06),
          0.03,
          Math.sin(a) * (POND_RADIUS_Z + 0.06)
        );
        dummy.rotation.set(0, a + i * 0.4, 0);
        const sc = 0.85 + (i % 4) * 0.18;
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        shoreStonesRef.current.setMatrixAt(i, dummy.matrix);
      }
      shoreStonesRef.current.instanceMatrix.needsUpdate = true;
      shoreStonesRef.current.computeBoundingSphere();
    }

    // Upload flower metadata to WASM linear heap & set petal tints
    const specs = new Float32Array(MEADOW_FLOWERS.length * 4);
    for (let i = 0; i < MEADOW_FLOWERS.length; i++) {
      const f = MEADOW_FLOWERS[i];
      specs[i * 4] = f.x;
      specs[i * 4 + 1] = groundHeightAt(f.x, f.z);
      specs[i * 4 + 2] = f.z;
      specs[i * 4 + 3] = f.scale;
      if (petalInstRef.current) {
        petalInstRef.current.setColorAt(i, tint.set(f.petalColor));
      }
    }
    getForestSimBridge().uploadFloraSpecs(specs);
    if (petalInstRef.current?.instanceColor) {
      petalInstRef.current.instanceColor.needsUpdate = true;
    }

    heroTreeData.forEach((entry, idx) => {
      const grp = heroTreeRefs.current[idx];
      if (grp) tagInspectable(grp, 'trees', entry.spec.name);
    });
    if (pondGroupRef.current) {
      tagInspectable(pondGroupRef.current, 'pond', 'Moonlit Clearing Pond');
    }
  }, [heroTreeData, wasmRevision]);

  useEffect(() => () => terrainGeo.dispose(), [terrainGeo]);
  useEffect(() => () => ridgeGeo.dispose(), [ridgeGeo]);
  useEffect(() => () => pondMaterial.dispose(), [pondMaterial]);
  useEffect(() => {
    return () => {
      assets.pineTrunkGeo.dispose();
      assets.pineCrownGeo.dispose();
      assets.boulderGeo.dispose();
      assets.shoreStoneGeo.dispose();
      assets.canopyLobeGeo.dispose();
      assets.flowerStemGeo.dispose();
      assets.flowerCupGeo.dispose();
      assets.flowerCenterGeo.dispose();
    };
  }, [assets]);
  useEffect(() => {
    return () => {
      heroTreeData.forEach((entry) => {
        entry.trunkGeo.dispose();
        entry.boughs.forEach((b) => b.dispose());
      });
    };
  }, [heroTreeData]);

  // 7. Per-frame animation synced with WASM typed-array flora kinematics
  useFrame((state) => {
    const story = storyRef.current;
    const t = state.clock.elapsedTime;
    const bridge = getForestSimBridge();

    const showWorld = story.backdropReveal > 0.04;
    if (terrainMeshRef.current) terrainMeshRef.current.visible = story.backdropReveal > 0.02;
    if (ridgeMeshRef.current) ridgeMeshRef.current.visible = showWorld;
    if (groveGroupRef.current) groveGroupRef.current.visible = showWorld;
    if (pondGroupRef.current) pondGroupRef.current.visible = story.backdropReveal > 0.02;

    if (terrainMatRef.current) {
      terrainMatRef.current.color
        .setHex(0x1b2b44)
        .lerp(_tmpColor.setHex(0x417e76), 0.25 + story.natureRadiance * 0.75);
    }

    // Pond uniforms
    pondUniforms.uTime.value = t;
    pondUniforms.uRadiance.value = story.natureRadiance;
    if (story.boy.visible) {
      pondUniforms.uSpiritPos.value.set(story.boy.x, 1, story.boy.z);
      pondUniforms.uSpiritStrength.value = story.boy.alpha;
    } else if (story.girl.visible) {
      pondUniforms.uSpiritPos.value.set(story.girl.x, 1, story.girl.z);
      pondUniforms.uSpiritStrength.value = story.girl.glow;
    } else {
      pondUniforms.uSpiritStrength.value = story.star.visible ? 0.85 : 0;
      pondUniforms.uSpiritPos.value.set(story.star.x, story.star.y, story.star.z);
    }

    // Hero Trees growth, sway & bark awakening
    const showTrees = story.sceneId !== 'scene1' || story.localFrame >= 192;
    heroTreeData.forEach((entry, idx) => {
      const grp = heroTreeRefs.current[idx];
      const canopy = heroCanopyRefs.current[idx];
      const trunkMat = heroTrunkMats.current[idx];
      const mote = heroMoteRefs.current[idx];
      if (!grp || !canopy || !trunkMat) return;

      const dist = Math.hypot(entry.spec.x - story.bloomOriginX, entry.spec.z - story.bloomOriginZ);
      const bloomReach =
        story.bloomRadius <= 0.1
          ? 0
          : Math.max(0, Math.min(1, (story.bloomRadius - dist + 1.5) / 3.5));
      const localAwake = Math.max(story.treeIllumination, bloomReach * 0.72);

      grp.visible = showTrees;
      canopy.visible = localAwake > 0.06;
      if (canopy.visible) {
        canopy.scale.setScalar(0.35 + localAwake * 0.75);
        canopy.rotation.z = Math.sin(t * 0.9 + entry.spec.id) * 0.032;
        if (mote) mote.visible = localAwake > 0.72;
      }
      trunkMat.color.copy(_treeDark).lerp(_treeAwake, Math.min(1, localAwake * 1.4));
    });

    // Zero-allocation WASM typed-array update for all 140 meadow flowers
    const mats = bridge.updateFloraInstances(
      MEADOW_FLOWERS.length,
      story.bloomOriginX,
      story.bloomOriginZ,
      story.bloomRadius,
      t
    );
    if (stemInstRef.current && petalInstRef.current && centerInstRef.current) {
      (stemInstRef.current.instanceMatrix.array as Float32Array).set(mats);
      (petalInstRef.current.instanceMatrix.array as Float32Array).set(mats);
      (centerInstRef.current.instanceMatrix.array as Float32Array).set(mats);
      stemInstRef.current.instanceMatrix.needsUpdate = true;
      petalInstRef.current.instanceMatrix.needsUpdate = true;
      centerInstRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  const pondScaleZ = POND_RADIUS_Z / POND_RADIUS_X;

  return (
    <>
      {/* Smooth Clearing Terrain (WASM Heightfield + Normals + PBR Moss/Soil Maps) */}
      <mesh ref={terrainMeshRef} geometry={terrainGeo} receiveShadow>
        <meshStandardMaterial
          ref={terrainMatRef}
          color="#3b6e66"
          map={textures.meadowAlbedo}
          normalMap={textures.meadowNormal}
          normalScale={new THREE.Vector2(1.1, 1.1)}
          roughnessMap={textures.meadowRoughness}
          roughness={0.88}
          metalness={0.02}
        />
      </mesh>

      {/* Smooth Distant Alpine Ridge Foothills */}
      <mesh ref={ridgeMeshRef} geometry={ridgeGeo}>
        <meshStandardMaterial
          color="#24385c"
          map={textures.rockAlbedo}
          normalMap={textures.rockNormal}
          roughnessMap={textures.rockRoughness}
          roughness={0.92}
          metalness={0.04}
          side={THREE.BackSide}
        />
      </mesh>

      {/* Instanced Outer Pine Grove & Mossy Clearing Boulders */}
      <group ref={groveGroupRef}>
        <instancedMesh
          ref={groveTrunksRef}
          args={[assets.pineTrunkGeo, undefined, 36]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            color="#4a485e"
            map={textures.barkAlbedo}
            normalMap={textures.barkNormal}
            roughnessMap={textures.barkRoughness}
            roughness={0.92}
          />
        </instancedMesh>

        <instancedMesh
          ref={groveCrownsRef}
          args={[assets.pineCrownGeo, undefined, 36]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            color="#356f75"
            map={textures.foliageAlbedo}
            normalMap={textures.foliageNormal}
            roughnessMap={textures.foliageRoughness}
            roughness={0.74}
            metalness={0.03}
          />
        </instancedMesh>

        <instancedMesh
          ref={bouldersRef}
          args={[assets.boulderGeo, undefined, 22]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            color="#667698"
            map={textures.rockAlbedo}
            normalMap={textures.rockNormal}
            normalScale={new THREE.Vector2(1.1, 1.1)}
            roughnessMap={textures.rockRoughness}
            roughness={0.86}
            metalness={0.05}
          />
        </instancedMesh>
      </group>

      {/* Hero Grove Trees (Flared Lathe Trunks + TubeGeometry Boughs + Organic Canopies) */}
      {heroTreeData.map((tree, idx) => (
        <group
          key={tree.spec.id}
          ref={(el) => {
            heroTreeRefs.current[idx] = el;
          }}
          position={[tree.spec.x, tree.gy, tree.spec.z]}
        >
          <mesh geometry={tree.trunkGeo} castShadow receiveShadow>
            <meshStandardMaterial
              ref={(m) => {
                if (m) heroTrunkMats.current[idx] = m;
              }}
              color="#625a70"
              map={textures.barkAlbedo}
              normalMap={textures.barkNormal}
              normalScale={new THREE.Vector2(1.2, 1.2)}
              roughnessMap={textures.barkRoughness}
              roughness={0.9}
              metalness={0.02}
            />
          </mesh>

          {tree.boughs.map((bGeo, bIdx) => (
            <mesh key={bIdx} geometry={bGeo} castShadow receiveShadow>
              <meshStandardMaterial
                color="#554d63"
                map={textures.barkAlbedo}
                normalMap={textures.barkNormal}
                roughnessMap={textures.barkRoughness}
                roughness={0.9}
              />
            </mesh>
          ))}

          <group
            ref={(el) => {
              heroCanopyRefs.current[idx] = el;
            }}
            position={[0, tree.spec.height * 0.82, 0]}
          >
            {tree.lobes.map(([lx, ly, lz, rad, hex], lIdx) => (
              <mesh
                key={lIdx}
                geometry={assets.canopyLobeGeo}
                position={[lx, ly, lz]}
                scale={[rad * 1.18, rad * 0.78, rad * 1.12]}
                castShadow
                receiveShadow
              >
                <meshStandardMaterial
                  color={hex}
                  map={textures.foliageAlbedo}
                  normalMap={textures.foliageNormal}
                  roughnessMap={textures.foliageRoughness}
                  emissive="#164a42"
                  emissiveIntensity={0.32}
                  roughness={0.68}
                  metalness={0.02}
                />
              </mesh>
            ))}
            <mesh
              ref={(el) => {
                heroMoteRefs.current[idx] = el;
              }}
              position={[0.3, 0.9, 0.6]}
            >
              <sphereGeometry args={[0.1, 14, 12]} />
              <meshBasicMaterial color={[1.6, 1.5, 1.0]} toneMapped={false} />
            </mesh>
          </group>

          {/* Dedicated Layer-1 Raycast Collider */}
          <mesh layers={1} position={[0, tree.spec.height * 0.5, 0]}>
            <cylinderGeometry args={[tree.spec.radius * 2.4, tree.spec.radius * 1.4, tree.spec.height, 12]} />
            <meshBasicMaterial visible={false} />
          </mesh>
        </group>
      ))}

      {/* Moonlit Pond Basin + Smooth River Cobbles + Notched Lily Pads */}
      <group ref={pondGroupRef} position={[POND_CENTER_X, -0.08, POND_CENTER_Z]}>
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[POND_RADIUS_X, POND_RADIUS_Z, 1]}
          material={pondMaterial}
          receiveShadow
        >
          <circleGeometry args={[1, 64]} />
        </mesh>

        <instancedMesh ref={shoreStonesRef} args={[assets.shoreStoneGeo, undefined, 18]} receiveShadow>
          <meshStandardMaterial
            color="#5b6a8e"
            map={textures.rockAlbedo}
            normalMap={textures.rockNormal}
            roughnessMap={textures.rockRoughness}
            roughness={0.82}
          />
        </instancedMesh>

        {[0, 1, 2, 3, 4].map((i) => (
          <mesh
            key={i}
            position={[-2.2 + i * 1.15, 0.025, -0.5 + ((i % 2) * 0.9 - 0.3)]}
            rotation={[0, i * 1.3, 0]}
          >
            <cylinderGeometry args={[0.28, 0.28, 0.02, 24, 1, false, 0, Math.PI * 1.88]} />
            <meshStandardMaterial
              color="#3c8f78"
              map={textures.foliageAlbedo}
              normalMap={textures.foliageNormal}
              roughnessMap={textures.foliageRoughness}
              roughness={0.55}
            />
          </mesh>
        ))}

        {/* Pond Layer-1 Raycast Collider */}
        <mesh layers={1} scale={[1, 1, pondScaleZ]}>
          <cylinderGeometry args={[POND_RADIUS_X, POND_RADIUS_X, 0.6, 20]} />
          <meshBasicMaterial visible={false} />
        </mesh>
      </group>

      {/* Instanced Meadow Blossoms driven per frame by WASM Float32Array */}
      <instancedMesh
        ref={stemInstRef}
        args={[assets.flowerStemGeo, undefined, MEADOW_FLOWERS.length]}
        frustumCulled={false}
      >
        <meshStandardMaterial color="#5aa68f" roughness={0.68} />
      </instancedMesh>
      <instancedMesh
        ref={petalInstRef}
        args={[assets.flowerCupGeo, undefined, MEADOW_FLOWERS.length]}
        frustumCulled={false}
      >
        <meshStandardMaterial
          color="#ffffff"
          emissive="#3b5882"
          emissiveIntensity={0.62}
          roughness={0.34}
          side={THREE.DoubleSide}
        />
      </instancedMesh>
      <instancedMesh
        ref={centerInstRef}
        args={[assets.flowerCenterGeo, undefined, MEADOW_FLOWERS.length]}
        frustumCulled={false}
      >
        <meshStandardMaterial
          color="#f2e4ac"
          emissive="#e6cb68"
          emissiveIntensity={1.1}
          roughness={0.28}
        />
      </instancedMesh>
    </>
  );
}
