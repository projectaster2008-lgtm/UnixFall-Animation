import { Component, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MutableRefObject, ReactNode } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { ChevronDown, ChevronUp, Compass, Eye, Move3d, Sparkles, X } from 'lucide-react';
import { INSPECTABLE_INFO, InspectableSubjectKey } from '../three/forestActors';
import { createProceduralTextureSet } from '../three/proceduralTextures';
import { evaluateStoryAtFrame } from '../three/storyChoreography';
import { initForestSimWasm } from '../wasm/forestSimBridge';
import { CameraAndPostFX } from '../three/components/CameraAndPostFX';
import { ForestEnvironment } from '../three/components/ForestEnvironment';
import { SkyAndLighting } from '../three/components/SkyAndLighting';
import { SpiritCharacters } from '../three/components/SpiritCharacters';
import { CameraMode, ForestStageContext } from '../three/components/sceneContext';

export type { CameraMode };

interface ThreeForestStageProps {
  frame: number;
  frameRef: MutableRefObject<number>;
  onSwitchToBgi: () => void;
}

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

interface BoundaryProps {
  onError: (msg: string) => void;
  children: ReactNode;
}

interface BoundaryState {
  hasError: boolean;
}

class WebglErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { hasError: false };

  static getDerivedStateFromError(): BoundaryState {
    return { hasError: true };
  }

  componentDidCatch(): void {
    this.props.onError('WebGL rendering is unavailable in this browser context.');
  }

  render(): ReactNode {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

/**
 * Modular React Three Fiber + Three.js + drei stage for the Combinations edition.
 * Combines C++/WASM typed-array terrain/flora/firefly simulation, smooth PBR geometry
 * with albedo/normal/roughness maps, procedural HDRI IBL lighting, soft shadows,
 * exponential fog, ACES Filmic tone mapping, and Bloom + N8AO + Vignette post-FX.
 */
export function ThreeForestStage({ frame, frameRef, onSwitchToBgi }: ThreeForestStageProps) {
  const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), []);
  const textures = useMemo(() => createProceduralTextureSet(isSoftwareGl ? 1 : 4), [isSoftwareGl]);

  const cameraModeRef = useRef<CameraMode>('auto');
  const [cameraMode, setCameraMode] = useState<CameraMode>('auto');
  const [hudOpen, setHudOpen] = useState<boolean>(true);
  const [inspected, setInspected] = useState<{
    key: InspectableSubjectKey;
    label: string;
  } | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [wasmRevision, setWasmRevision] = useState<number>(0);

  const storyRef = useRef(evaluateStoryAtFrame(Math.floor(frame)));
  const focusTargetRef = useRef<THREE.Vector3 | null>(null);
  const canvasDomRef = useRef<HTMLCanvasElement | null>(null);

  const storyNow = evaluateStoryAtFrame(frame);

  // Sync camera mode ref
  useEffect(() => {
    cameraModeRef.current = cameraMode;
    if (cameraMode === 'auto') {
      focusTargetRef.current = null;
    }
  }, [cameraMode]);

  // Instantiate compiled C++ WebAssembly forest simulation on mount
  useEffect(() => {
    let active = true;
    initForestSimWasm()
      .then((ready) => {
        if (active && ready) {
          setWasmRevision((rev) => rev + 1);
        }
      })
      .catch(() => {
        // Fallback path inside forestSimBridge keeps deterministic parity if WASM load fails
      });
    return () => {
      active = false;
    };
  }, []);

  // Dispose procedural PBR textures on unmount
  useEffect(() => {
    return () => {
      textures.dispose();
    };
  }, [textures]);

  // Toggle HUD controls with 'H' hotkey
  useEffect(() => {
    const handleHudHotkey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'h' || e.key === 'H') {
        setHudOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleHudHotkey);
    return () => window.removeEventListener('keydown', handleHudHotkey);
  }, []);

  const handleSwitchToOrbit = useCallback(() => {
    if (cameraModeRef.current === 'auto') {
      cameraModeRef.current = 'orbit';
      setCameraMode('orbit');
    }
  }, []);

  const handleInspect = useCallback((subject: { key: InspectableSubjectKey; label: string }) => {
    setInspected(subject);
  }, []);

  const handleContextLost = useCallback((e: Event) => {
    e.preventDefault();
    setWebglError('3D WebGL context was suspended.');
  }, []);

  const handleContextRestored = useCallback(() => {
    setWebglError(null);
  }, []);

  useEffect(() => {
    const dom = canvasDomRef.current;
    return () => {
      if (dom) {
        dom.removeEventListener('webglcontextlost', handleContextLost);
        dom.removeEventListener('webglcontextrestored', handleContextRestored);
      }
    };
  }, [handleContextLost, handleContextRestored]);

  const contextValue = useMemo(
    () => ({
      textures,
      storyRef,
      frameRef,
      cameraModeRef,
      isSoftwareGl,
      wasmRevision,
    }),
    [textures, frameRef, isSoftwareGl, wasmRevision]
  );

  const activeInspectMeta = inspected ? INSPECTABLE_INFO[inspected.key] : null;

  return (
    <div
      data-testid="three-forest-stage"
      data-camera-mode={cameraMode}
      className="relative aspect-[4/3] w-full overflow-hidden bg-[#04060D]"
    >
      <div className="h-full w-full cursor-grab active:cursor-grabbing">
        {!webglError && (
          <WebglErrorBoundary onError={setWebglError}>
            <ForestStageContext.Provider value={contextValue}>
              <Canvas
                shadows={isSoftwareGl ? false : 'soft'}
                dpr={isSoftwareGl ? 1 : [1, 1.75]}
                frameloop={isSoftwareGl ? 'demand' : 'always'}
                camera={{ fov: 46, near: 0.2, far: 160, position: [0, 3.2, 12.2] }}
                gl={{
                  antialias: !isSoftwareGl,
                  toneMapping: THREE.ACESFilmicToneMapping,
                  toneMappingExposure: 1.12,
                  powerPreference: 'high-performance',
                }}
                onCreated={({ gl }) => {
                  const dom = gl.domElement;
                  canvasDomRef.current = dom;
                  dom.addEventListener('webglcontextlost', handleContextLost);
                  dom.addEventListener('webglcontextrestored', handleContextRestored);
                }}
              >
                <CameraAndPostFX
                  cameraMode={cameraMode}
                  frame={frame}
                  focusTargetRef={focusTargetRef}
                  onSwitchToOrbit={handleSwitchToOrbit}
                  onInspect={handleInspect}
                />
                <SkyAndLighting />
                <ForestEnvironment />
                <SpiritCharacters />
              </Canvas>
            </ForestStageContext.Provider>
          </WebglErrorBoundary>
        )}
      </div>

      {webglError && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-[#060A14]/95 p-6 text-center">
          <p className="text-sm text-[#C8DCFF]">{webglError}</p>
          <button
            type="button"
            onClick={onSwitchToBgi}
            className="rounded-lg bg-[#D6E4FF] px-4 py-2 text-xs font-semibold text-[#060A14] hover:bg-[#EAF1FF] cursor-pointer"
          >
            Switch to 2D BGI Mode
          </button>
        </div>
      )}

      {/* Finale Typography Overlay */}
      {storyNow.sceneId === 'end' && (
        <div className="pointer-events-none absolute inset-x-0 top-[22%] z-10 flex flex-col items-center text-center">
          <p className="font-mono text-2xl sm:text-3xl font-bold tracking-[0.22em] text-[#F2E4AC] drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]">
            THE END
          </p>
          <p className="mt-2 text-sm sm:text-base font-medium text-[#E6EEFF] drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
            The forest lives on.
          </p>
        </div>
      )}

      {/* Clean Semantic Subtitle Layer (no box, high-contrast shadow) */}
      {storyNow.subtitle && storyNow.sceneId !== 'end' && (
        <div
          className={`pointer-events-none absolute inset-x-4 z-10 flex flex-col gap-0.5 transition-all duration-200 ${
            hudOpen ? 'bottom-16' : 'bottom-10'
          }`}
        >
          <span
            className="font-mono text-xs sm:text-sm font-bold tracking-wide drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]"
            style={{ color: storyNow.subtitle.color }}
          >
            {storyNow.subtitle.speaker}
          </span>
          <p className="font-mono text-sm sm:text-base font-semibold leading-snug text-[#F4F8FF] drop-shadow-[0_2px_6px_rgba(0,0,0,0.98)]">
            {storyNow.subtitle.line1}
          </p>
          {storyNow.subtitle.line2 && (
            <p className="font-mono text-sm sm:text-base font-semibold leading-snug text-[#F4F8FF] drop-shadow-[0_2px_6px_rgba(0,0,0,0.98)]">
              {storyNow.subtitle.line2}
            </p>
          )}
        </div>
      )}

      {/* Inspectable Focus Card */}
      {hudOpen && activeInspectMeta && (
        <div className="absolute left-3 right-3 bottom-14 z-10 flex items-start justify-between gap-3 rounded-lg border border-[#2A3E68] bg-[#060A14]/92 px-3.5 py-2.5 text-left shadow-lg sm:left-auto sm:right-4 sm:max-w-xs">
          <div className="flex flex-col gap-0.5">
            <div className="flex items-center gap-1.5 text-[11px] text-[#8BA3CC]">
              <Sparkles className="h-3 w-3 text-[#F2E4AC]" aria-hidden="true" />
              <span>{activeInspectMeta.subtitle}</span>
            </div>
            <p className="text-xs font-semibold text-[#E6EEFF]">
              {inspected?.label || activeInspectMeta.title}
            </p>
            <p className="text-[11px] leading-snug text-[#B2C4E2]">{activeInspectMeta.detail}</p>
          </div>
          <button
            type="button"
            onClick={() => setInspected(null)}
            aria-label="Close inspection details"
            className="rounded p-1 text-[#8BA3CC] hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Collapsible Bottom Control Dock */}
      <div className="pointer-events-none absolute inset-x-0 bottom-2.5 z-10 flex flex-col items-center px-3">
        <button
          type="button"
          onClick={() => setHudOpen((o) => !o)}
          aria-expanded={hudOpen}
          className="pointer-events-auto mb-1 inline-flex items-center gap-1 rounded-md border border-[#2A3E68] bg-[#060A14]/90 px-2.5 py-0.5 text-[11px] font-medium text-[#C8DCFF] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
        >
          {hudOpen ? (
            <>
              <ChevronDown className="h-3 w-3" aria-hidden="true" />
              Hide Controls
            </>
          ) : (
            <>
              <ChevronUp className="h-3 w-3" aria-hidden="true" />
              Show Controls
            </>
          )}
        </button>

        {hudOpen && (
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-lg border border-[#2A3E68] bg-[#060A14]/92 px-3 py-1.5 shadow-lg">
            <div role="group" aria-label="3D Camera Mode" className="flex items-center gap-1">
              <button
                type="button"
                aria-pressed={cameraMode === 'auto'}
                onClick={() => setCameraMode('auto')}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  cameraMode === 'auto'
                    ? 'bg-[#223458] text-[#D6E4FF]'
                    : 'text-[#8BA3CC] hover:text-[#E6EEFF]'
                }`}
              >
                <Eye className="h-3 w-3" aria-hidden="true" />
                Auto Cam
              </button>
              <button
                type="button"
                aria-pressed={cameraMode === 'orbit'}
                onClick={() => setCameraMode('orbit')}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  cameraMode === 'orbit'
                    ? 'bg-[#223458] text-[#D6E4FF]'
                    : 'text-[#8BA3CC] hover:text-[#E6EEFF]'
                }`}
              >
                <Move3d className="h-3 w-3" aria-hidden="true" />
                Orbit
              </button>
              <button
                type="button"
                aria-pressed={cameraMode === 'explore'}
                onClick={() => setCameraMode('explore')}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  cameraMode === 'explore'
                    ? 'bg-[#223458] text-[#D6E4FF]'
                    : 'text-[#8BA3CC] hover:text-[#E6EEFF]'
                }`}
              >
                <Compass className="h-3 w-3" aria-hidden="true" />
                Free Roam
              </button>
            </div>
            <span className="hidden sm:inline text-[11px] text-[#6D85AD]" aria-hidden="true">
              ·
            </span>
            <span className="hidden sm:inline text-[11px] text-[#8BA3CC] whitespace-nowrap">
              {cameraMode === 'explore'
                ? 'WASD move · Drag look · Click forest'
                : 'Drag to orbit · Scroll zoom · Click objects'}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
