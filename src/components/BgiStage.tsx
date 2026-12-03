import { useEffect, useRef } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Monitor,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import {
  BASE_FPS,
  BGI_HEIGHT,
  BGI_WIDTH,
  SCENES,
  TIMELINE,
  formatTimecode,
  getTimelineEntryAtFrame,
  getTotalFrames,
} from '../animation/timeline';
import { BgiBuffer } from '../bgi/BgiBuffer';
import { renderBgiFrame } from '../bgi/renderScenes';
import { renderCompactBgiFrame } from '../bgi/renderCompactScenes';

export type AnimationEdition = 'original' | 'compact';

interface BgiStageProps {
  frame: number;
  isPlaying: boolean;
  speed: number;
  scanlines: boolean;
  onTogglePlay: () => void;
  onRestart: () => void;
  onPrevScene: () => void;
  onNextScene: () => void;
  onSeekFrame: (frame: number) => void;
  onChangeSpeed: (speed: number) => void;
  onToggleScanlines: () => void;
  frameRef: React.MutableRefObject<number>;
  edition: AnimationEdition;
  onEditionChange: (edition: AnimationEdition) => void;
}

const SPEED_OPTIONS = [0.5, 1, 1.5, 2] as const;

export function BgiStage({
  frame,
  isPlaying,
  speed,
  scanlines,
  onTogglePlay,
  onRestart,
  onPrevScene,
  onNextScene,
  onSeekFrame,
  onChangeSpeed,
  onToggleScanlines,
  frameRef,
  edition,
  onEditionChange,
}: BgiStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bufferRef = useRef<BgiBuffer | null>(null);
  const imageDataRef = useRef<ImageData | null>(null);
  const lastDrawnFrameRef = useRef<number>(-1);

  const totalFrames = getTotalFrames();
  const currentEntry = getTimelineEntryAtFrame(frame);
  const currentSceneIdx = SCENES.findIndex((s) => s.id === currentEntry.scene.id);

  // Draw the current BGI frame cleanly without triggering React re-renders
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!bufferRef.current) {
      bufferRef.current = new BgiBuffer();
    }
    if (!imageDataRef.current) {
      imageDataRef.current = ctx.createImageData(BGI_WIDTH, BGI_HEIGHT);
    }

    lastDrawnFrameRef.current = -1;
    let rafId = 0;
    const drawLoop = () => {
      const targetFrame = Math.floor(frameRef.current);
      if (targetFrame !== lastDrawnFrameRef.current && bufferRef.current && imageDataRef.current) {
        if (edition === 'compact') {
          renderCompactBgiFrame(bufferRef.current, targetFrame);
        } else {
          renderBgiFrame(bufferRef.current, targetFrame);
        }
        imageDataRef.current.data.set(bufferRef.current.pixels);
        ctx.putImageData(imageDataRef.current, 0, 0);
        lastDrawnFrameRef.current = targetFrame;
      }
      rafId = window.requestAnimationFrame(drawLoop);
    };

    rafId = window.requestAnimationFrame(drawLoop);
    return () => window.cancelAnimationFrame(rafId);
  }, [frameRef, edition]);

  return (
    <section id="stage" aria-label="BGI animation stage" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-[#8BA3CC]">Browser animation</span>
        <div role="group" aria-label="Choose animation edition" className="flex items-center rounded-lg border border-[#2A3E68] bg-[#060A14] p-0.5">
          <button
            type="button"
            aria-pressed={edition === 'original'}
            onClick={() => onEditionChange('original')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${edition === 'original' ? 'bg-[#223458] text-[#D6E4FF]' : 'text-[#8BA3CC] hover:text-[#E6EEFF]'}`}
          >
            Original
          </button>
          <button
            type="button"
            aria-pressed={edition === 'compact'}
            onClick={() => onEditionChange('compact')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${edition === 'compact' ? 'bg-[#223458] text-[#D6E4FF]' : 'text-[#8BA3CC] hover:text-[#E6EEFF]'}`}
          >
            Compact
          </button>
        </div>
      </div>
      {/* 640x480 Moonlight Display Frame */}
      <div className="relative overflow-hidden rounded-xl border border-[#1E2D4D] bg-[#04060D] shadow-[0_0_48px_rgba(124,166,232,0.08)]">
        <canvas
          ref={canvasRef}
          width={BGI_WIDTH}
          height={BGI_HEIGHT}
          data-testid="bgi-canvas"
          data-edition={edition}
          className="bgi-canvas block w-full aspect-[4/3] bg-black"
        />
        {!isPlaying && frame === 0 && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/40">
            <button
              type="button"
              onClick={onTogglePlay}
              className="inline-flex items-center gap-2.5 rounded-xl border border-[#93B8F7]/50 bg-[#0D1426]/90 px-5 py-3 text-sm font-semibold text-[#E6EEFF] shadow-[0_0_24px_rgba(124,166,232,0.22)] hover:border-[#C8DCFF] hover:bg-[#172442] transition-colors cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current text-[#C8DCFF]" aria-hidden="true" />
              Play Animation
            </button>
          </div>
        )}
        {scanlines && (
          <div
            aria-hidden="true"
            className="crt-scanlines pointer-events-none absolute inset-0 opacity-55"
          />
        )}
      </div>

      {/* Transport & Timeline Scrubber */}
      <div className="rounded-xl border border-[#1E2D4D] bg-[#0D1426] p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onTogglePlay}
              className="inline-flex items-center gap-2 rounded-lg bg-[#D6E4FF] px-4 py-2 text-xs font-semibold text-[#060A14] hover:bg-[#EAF1FF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  Play
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onPrevScene}
              disabled={currentSceneIdx <= 0}
              aria-label="Previous scene"
              className="inline-flex items-center justify-center rounded-lg border border-[#2A3E68] bg-[#131E38] px-2.5 py-2 text-xs font-medium text-[#C8DCFF] hover:border-[#49669E] hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onNextScene}
              disabled={currentSceneIdx >= SCENES.length - 1}
              aria-label="Next scene"
              className="inline-flex items-center justify-center rounded-lg border border-[#2A3E68] bg-[#131E38] px-2.5 py-2 text-xs font-medium text-[#C8DCFF] hover:border-[#49669E] hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onRestart}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A3E68] bg-[#131E38] px-3 py-2 text-xs font-medium text-[#C8DCFF] hover:border-[#49669E] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Restart
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-xs tabular-nums text-[#8BA3CC]">
              {formatTimecode(frame, BASE_FPS)} / {formatTimecode(totalFrames, BASE_FPS)} · Frame{' '}
              {frame + 1}/{totalFrames}
            </span>

            <div className="flex items-center rounded-lg border border-[#2A3E68] bg-[#060A14] p-0.5">
              {SPEED_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => onChangeSpeed(opt)}
                  className={`rounded-md px-2 py-1 font-mono text-xs tabular-nums transition-colors cursor-pointer ${
                    speed === opt
                      ? 'bg-[#223458] text-[#D6E4FF] font-semibold'
                      : 'text-[#8BA3CC] hover:text-[#E6EEFF]'
                  }`}
                >
                  {opt}x
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onToggleScanlines}
              aria-pressed={scanlines}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                scanlines
                  ? 'border-[#93B8F7]/60 bg-[#93B8F7]/15 text-[#D6E4FF]'
                  : 'border-[#2A3E68] bg-[#131E38] text-[#8BA3CC] hover:text-[#E6EEFF]'
              }`}
            >
              <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
              CRT Scanlines
            </button>
          </div>
        </div>

        {/* Scrubber */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="timeline-scrubber" className="sr-only">
            Animation timeline scrubber
          </label>
          <input
            id="timeline-scrubber"
            type="range"
            min={0}
            max={totalFrames - 1}
            value={frame}
            onChange={(e) => onSeekFrame(Number(e.target.value))}
            className="w-full accent-[#C8DCFF] cursor-pointer"
          />
          <div className="grid grid-cols-7 gap-1 text-[11px] font-mono text-[#6D85AD]">
            {TIMELINE.map((item, idx) => {
              const shortLabel = item.scene.id === 'end' ? 'End' : `S${idx + 1}`;
              return (
                <button
                  key={item.scene.id}
                  type="button"
                  onClick={() => onSeekFrame(item.startFrame)}
                  className={`text-center sm:text-left hover:text-[#E6EEFF] transition-colors cursor-pointer ${
                    currentEntry.scene.id === item.scene.id ? 'text-[#C8DCFF] font-semibold' : ''
                  }`}
                >
                  <span className="sm:hidden">{shortLabel}</span>
                  <span className="hidden sm:inline">{item.scene.numberLabel}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Active Scene Story Caption (story-focused without DOSBox dev details) */}
      <article className="rounded-xl border border-[#1E2D4D] bg-[#0D1426] p-5 flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#8BA3CC]">
          <span className="font-medium text-[#C8DCFF]">{currentEntry.scene.numberLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="text-[#E8DCB5]">Clair de Lune Nocturne</span>
        </div>
        <h1 className="text-xl font-semibold tracking-tight text-[#E6EEFF]">
          {currentEntry.scene.title}
        </h1>
        <p className="text-sm leading-relaxed text-[#B2C4E2]">{currentEntry.scene.summary}</p>
      </article>
    </section>
  );
}
