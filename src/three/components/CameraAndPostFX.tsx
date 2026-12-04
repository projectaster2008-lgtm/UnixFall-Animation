import { useEffect, useRef } from 'react';
import type { MutableRefObject } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { Bloom, EffectComposer, N8AO, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { INSPECTABLE_INFO, InspectableSubjectKey } from '../forestActors';
import { evaluateStoryAtFrame, groundHeightAt } from '../storyChoreography';
import { CameraMode, useForestStage } from './sceneContext';

interface CameraAndPostFXProps {
  cameraMode: CameraMode;
  frame: number;
  focusTargetRef: MutableRefObject<THREE.Vector3 | null>;
  onSwitchToOrbit: () => void;
  onInspect: (subject: { key: InspectableSubjectKey; label: string }) => void;
}

const _camGoal = new THREE.Vector3();
const _targetGoal = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _pointerNdc = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();
_raycaster.layers.set(1);

function isWorldVisible(obj: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (!cur.visible) return false;
    cur = cur.parent;
  }
  return true;
}

/**
 * Coordinates frame evaluation, Auto/Orbit/Free-Roam camera rigs,
 * layer-1 raycast inspection, software-WebGL pacing, and GPU post-processing
 * (Bloom, subtle N8AO SSAO, Vignette, ACES Filmic ToneMapping).
 */
export function CameraAndPostFX({
  cameraMode,
  frame,
  focusTargetRef,
  onSwitchToOrbit,
  onInspect,
}: CameraAndPostFXProps) {
  const { camera, scene, gl, invalidate } = useThree();
  const { storyRef, frameRef, cameraModeRef, isSoftwareGl } = useForestStage();

  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const pressedKeysRef = useRef<Record<string, boolean>>({});
  const lookStateRef = useRef({
    yaw: 0,
    pitch: -0.14,
    isLooking: false,
    pointerIsDown: false,
    downX: 0,
    downY: 0,
    movedDist: 0,
  });

  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.target.set(0, 1.3, 0);
      controlsRef.current.update();
    }
  }, []);

  useEffect(() => {
    if (cameraMode !== 'explore') {
      lookStateRef.current.isLooking = false;
    }
    if (isSoftwareGl) invalidate();
  }, [cameraMode, frame, isSoftwareGl, invalidate]);

  // Software-WebGL demand pacing using WebGL2 fenceSync + 80ms yield
  useEffect(() => {
    if (!isSoftwareGl) return;
    let disposed = false;
    let timerId = 0;

    const scheduleNext = () => {
      if (disposed) return;
      const ctx = gl.getContext() as WebGL2RenderingContext;
      const sync = ctx.fenceSync ? ctx.fenceSync(ctx.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      ctx.flush();

      const poll = () => {
        if (disposed) return;
        const status =
          sync && ctx.getSyncParameter ? ctx.getSyncParameter(sync, ctx.SYNC_STATUS) : ctx.SIGNALED;
        if (status === ctx.UNSIGNALED) {
          timerId = window.setTimeout(poll, 5);
        } else {
          if (sync && ctx.deleteSync) ctx.deleteSync(sync);
          timerId = window.setTimeout(() => {
            if (!disposed) {
              invalidate();
              scheduleNext();
            }
          }, 80);
        }
      };
      timerId = window.setTimeout(poll, 5);
    };

    invalidate();
    scheduleNext();
    return () => {
      disposed = true;
      window.clearTimeout(timerId);
    };
  }, [isSoftwareGl, gl, invalidate]);

  // Keyboard & pointer listeners for Free Roam + Layer-1 click inspection
  useEffect(() => {
    const dom = gl.domElement;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      pressedKeysRef.current[e.code] = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      pressedKeysRef.current[e.code] = false;
    };
    const onWheel = () => {
      if (cameraModeRef.current === 'auto') onSwitchToOrbit();
    };
    const onPointerDown = (e: PointerEvent) => {
      const ls = lookStateRef.current;
      ls.pointerIsDown = true;
      ls.downX = e.clientX;
      ls.downY = e.clientY;
      ls.movedDist = 0;
      if (cameraModeRef.current === 'explore') ls.isLooking = true;
    };
    const onPointerMove = (e: PointerEvent) => {
      const ls = lookStateRef.current;
      ls.movedDist = Math.max(ls.movedDist, Math.hypot(e.clientX - ls.downX, e.clientY - ls.downY));
      if (ls.pointerIsDown && ls.movedDist > 5 && cameraModeRef.current === 'auto') {
        onSwitchToOrbit();
      }
      if (ls.isLooking && cameraModeRef.current === 'explore') {
        ls.yaw -= e.movementX * 0.004;
        ls.pitch = THREE.MathUtils.clamp(ls.pitch - e.movementY * 0.004, -0.75, 0.55);
      }
    };
    const onPointerUp = (e: PointerEvent) => {
      const ls = lookStateRef.current;
      ls.pointerIsDown = false;
      ls.isLooking = false;
      if (ls.movedDist > 6) return;

      const rect = dom.getBoundingClientRect();
      _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_pointerNdc, camera);
      const hits = _raycaster.intersectObjects(scene.children, true);
      const visibleHit = hits.find((h) => h.object.userData.inspectKey && isWorldVisible(h.object));
      if (visibleHit) {
        const hitObj = visibleHit.object;
        const key = hitObj.userData.inspectKey as InspectableSubjectKey;
        const label =
          (hitObj.userData.inspectLabel as string | undefined) || INSPECTABLE_INFO[key].title;
        onInspect({ key, label });
        const wp = new THREE.Vector3();
        hitObj.getWorldPosition(wp);
        const off = INSPECTABLE_INFO[key].focusOffset;
        focusTargetRef.current = new THREE.Vector3(wp.x + off[0], wp.y + off[1], wp.z + off[2]);
        if (cameraModeRef.current === 'auto') {
          onSwitchToOrbit();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    dom.addEventListener('wheel', onWheel, { passive: true });
    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      dom.removeEventListener('wheel', onWheel);
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
    };
  }, [gl, camera, scene, cameraModeRef, focusTargetRef, onInspect, onSwitchToOrbit]);

  // Evaluate story snapshot first each frame & apply smooth camera rig
  useFrame((_, delta) => {
    const dt = Math.min(0.1, delta || 0.016);
    const story = evaluateStoryAtFrame(Math.floor(frameRef.current));
    storyRef.current = story;

    const controls = controlsRef.current;
    const mode = cameraModeRef.current;
    const persp = camera as THREE.PerspectiveCamera;

    if (mode === 'auto') {
      const auto = story.autoCamera;
      _camGoal.set(auto.position[0], auto.position[1], auto.position[2]);
      _targetGoal.set(auto.target[0], auto.target[1], auto.target[2]);
      const k = isSoftwareGl ? 1 : 1 - Math.exp(-3.2 * dt);
      camera.position.lerp(_camGoal, k);
      if (controls) {
        controls.target.lerp(_targetGoal, k);
        controls.update();
      } else {
        camera.lookAt(_targetGoal);
      }
      if (persp.isPerspectiveCamera && Math.abs(persp.fov - auto.fov) > 0.05) {
        persp.fov = THREE.MathUtils.lerp(persp.fov, auto.fov, k);
        persp.updateProjectionMatrix();
      }
    } else if (mode === 'orbit') {
      if (controls && focusTargetRef.current) {
        const k = isSoftwareGl ? 1 : 1 - Math.exp(-5.0 * dt);
        controls.target.lerp(focusTargetRef.current, k);
        if (controls.target.distanceTo(focusTargetRef.current) < 0.04) {
          focusTargetRef.current = null;
        }
      }
      controls?.update();
    } else if (mode === 'explore') {
      const keys = pressedKeysRef.current;
      const ls = lookStateRef.current;
      const moveSpeed = 5.5 * dt;
      _forward.set(-Math.sin(ls.yaw), 0, -Math.cos(ls.yaw));
      _right.crossVectors(_forward, _up).normalize();
      if (keys['KeyW'] || keys['ArrowUp']) camera.position.addScaledVector(_forward, moveSpeed);
      if (keys['KeyS'] || keys['ArrowDown']) camera.position.addScaledVector(_forward, -moveSpeed);
      if (keys['KeyA'] || keys['ArrowLeft']) camera.position.addScaledVector(_right, -moveSpeed);
      if (keys['KeyD'] || keys['ArrowRight']) camera.position.addScaledVector(_right, moveSpeed);

      const dist = Math.hypot(camera.position.x, camera.position.z);
      if (dist > 20) {
        const s = 20 / dist;
        camera.position.x *= s;
        camera.position.z *= s;
      }
      camera.position.y = groundHeightAt(camera.position.x, camera.position.z) + 1.68;

      const lookDist = 6;
      const tx = camera.position.x - Math.sin(ls.yaw) * Math.cos(ls.pitch) * lookDist;
      const ty = camera.position.y + Math.sin(ls.pitch) * lookDist;
      const tz = camera.position.z - Math.cos(ls.yaw) * Math.cos(ls.pitch) * lookDist;
      if (controls) controls.target.set(tx, ty, tz);
      camera.lookAt(tx, ty, tz);
    }
  });

  return (
    <>
      <OrbitControls
        ref={controlsRef}
        makeDefault
        enabled={cameraMode !== 'explore'}
        enableDamping={!isSoftwareGl}
        dampingFactor={0.06}
        minDistance={3.2}
        maxDistance={26}
        maxPolarAngle={Math.PI * 0.48}
        minPolarAngle={0.12}
      />

      {!isSoftwareGl && (
        <EffectComposer multisampling={0}>
          <N8AO
            halfRes
            quality="low"
            aoRadius={0.55}
            intensity={0.9}
            distanceFalloff={0.8}
          />
          <Bloom
            mipmapBlur
            luminanceThreshold={0.92}
            intensity={0.62}
            radius={0.65}
          />
          <Vignette eskil={false} offset={0.28} darkness={0.44} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      )}
    </>
  );
}
