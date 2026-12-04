import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BASE_FPS,
  SCENES,
  SceneId,
  clampFrame,
  getSceneStartFrame,
  getTimelineEntryAtFrame,
  getTotalFrames,
} from './animation/timeline';
import { BgiStage } from './components/BgiStage';
import type { AnimationEdition, OriginalRenderMode } from './components/BgiStage';
import { CodePanel } from './components/CodePanel';
import { DosboxGuidePanel } from './components/DosboxGuidePanel';
import { MusicPlayer } from './components/MusicPlayer';
import { ScenePanel } from './components/ScenePanel';
import { StudioTab, TopBar } from './components/TopBar';
import { LAST_STAR_C_SOURCES } from './c_code/lastStarSources';
import type { CSourceId } from './c_code/lastStarSources';

export default function App() {
  const [uiFrame, setUiFrame] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playSignal, setPlaySignal] = useState<number>(0);
  const [musicToggleSignal, setMusicToggleSignal] = useState<number>(0);
  const [isMusicPlaying, setIsMusicPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<number>(0.5);
  const [scanlines, setScanlines] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<StudioTab>('scenes');
  const [selectedCSourceId, setSelectedCSourceId] = useState<CSourceId>('original');
  const [animationEdition, setAnimationEdition] = useState<AnimationEdition>('original');
  const [originalRenderMode, setOriginalRenderMode] = useState<OriginalRenderMode>('3d');

  const selectedCSource = LAST_STAR_C_SOURCES[selectedCSourceId];
  const frameRef = useRef<number>(0);
  const totalFrames = getTotalFrames();
  const currentEntry = getTimelineEntryAtFrame(uiFrame);

  useEffect(() => {
    document.body.dataset.state = isPlaying ? 'playing' : 'paused';
    document.body.dataset.scene = currentEntry.scene.id;
    document.body.dataset.animationEdition = animationEdition;
    document.body.dataset.originalMode = originalRenderMode;
  }, [isPlaying, currentEntry.scene.id, animationEdition, originalRenderMode]);

  useEffect(() => {
    if (!isPlaying) return;

    let rafId = 0;
    let lastTime = performance.now();
    let lastUiSync = lastTime;

    const tick = (now: number) => {
      const dtSec = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      let next = frameRef.current + dtSec * BASE_FPS * speed;
      if (next >= totalFrames) next = 0;
      frameRef.current = next;

      if (now - lastUiSync >= 120) {
        setUiFrame(clampFrame(next));
        lastUiSync = now;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying, speed, totalFrames]);

  const seekToFrame = useCallback((target: number) => {
    const clamped = clampFrame(target);
    frameRef.current = clamped;
    setUiFrame(clamped);
  }, []);

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((p) => !p);
    setPlaySignal((s) => s + 1);
  }, []);

  const handleJumpToScene = useCallback(
    (sceneId: SceneId) => {
      seekToFrame(getSceneStartFrame(sceneId));
      setIsPlaying(true);
      setPlaySignal((s) => s + 1);
    },
    [seekToFrame]
  );

  const handlePrevScene = useCallback(() => {
    const idx = SCENES.findIndex((s) => s.id === currentEntry.scene.id);
    if (idx > 0) handleJumpToScene(SCENES[idx - 1].id);
  }, [currentEntry.scene.id, handleJumpToScene]);

  const handleNextScene = useCallback(() => {
    const idx = SCENES.findIndex((s) => s.id === currentEntry.scene.id);
    if (idx >= 0 && idx < SCENES.length - 1) handleJumpToScene(SCENES[idx + 1].id);
  }, [currentEntry.scene.id, handleJumpToScene]);

  const handleRestart = useCallback(() => {
    seekToFrame(0);
    setIsPlaying(true);
    setPlaySignal((s) => s + 1);
  }, [seekToFrame]);

  const handleSelectCSource = useCallback((sourceId: CSourceId) => {
    setSelectedCSourceId(sourceId);
    setAnimationEdition(sourceId);
  }, []);

  const handleSelectEdition = useCallback((edition: AnimationEdition) => {
    setAnimationEdition(edition);
    setSelectedCSourceId(edition);
  }, []);

  const handlePlayAnimation = useCallback(() => {
    setIsPlaying(true);
    setPlaySignal((s) => s + 1);
  }, []);

  const handleDownloadC = useCallback(() => {
    const blob = new Blob([selectedCSource.source], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = selectedCSource.filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [selectedCSource]);

  return (
    <div className="min-h-screen bg-[#060A14] bg-[radial-gradient(ellipse_at_top,_rgba(100,145,235,0.10),_transparent_65%)] text-[#E6EEFF]">
      <TopBar
        onSelectTab={setActiveTab}
        onDownloadC={handleDownloadC}
        downloadFilename={selectedCSource.filename}
        isMusicPlaying={isMusicPlaying}
        onToggleMusic={() => setMusicToggleSignal((s) => s + 1)}
      />

      <main className="mx-auto max-w-[1360px] px-6 py-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          <div className="lg:col-span-7 xl:col-span-8 flex flex-col gap-4">
            <BgiStage
              frame={uiFrame}
              isPlaying={isPlaying}
              speed={speed}
              scanlines={scanlines}
              onTogglePlay={handleTogglePlay}
              onRestart={handleRestart}
              onPrevScene={handlePrevScene}
              onNextScene={handleNextScene}
              onSeekFrame={seekToFrame}
              onChangeSpeed={setSpeed}
              onToggleScanlines={() => setScanlines((s) => !s)}
              frameRef={frameRef}
              edition={animationEdition}
              onEditionChange={handleSelectEdition}
              originalRenderMode={originalRenderMode}
              onOriginalRenderModeChange={setOriginalRenderMode}
            />
            <MusicPlayer
              isAnimationPlaying={isPlaying}
              playSignal={playSignal}
              toggleSignal={musicToggleSignal}
              onMusicPlayingChange={setIsMusicPlaying}
            />
          </div>

          <aside
            aria-label="Storyline and Turbo C source inspector"
            className="lg:col-span-5 xl:col-span-4 rounded-xl border border-[#1E2D4D] bg-[#0D1426] p-4 flex flex-col gap-4"
          >
            <div
              role="tablist"
              aria-label="Studio panels"
              className="grid grid-cols-3 gap-1 rounded-lg border border-[#1E2D4D] bg-[#060A14] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'scenes'}
                onClick={() => setActiveTab('scenes')}
                className={activeTab === 'scenes'
                  ? 'rounded-md px-2 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer bg-[#172442] text-[#D6E4FF]'
                  : 'rounded-md px-2 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer text-[#8BA3CC] hover:text-[#E6EEFF]'}
              >
                Scenes
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'code'}
                onClick={() => setActiveTab('code')}
                className={activeTab === 'code'
                  ? 'rounded-md px-2 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer bg-[#172442] text-[#D6E4FF]'
                  : 'rounded-md px-2 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer text-[#8BA3CC] hover:text-[#E6EEFF]'}
              >
                C Source
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'dosbox'}
                onClick={() => setActiveTab('dosbox')}
                className={activeTab === 'dosbox'
                  ? 'rounded-md px-2 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer bg-[#172442] text-[#D6E4FF]'
                  : 'rounded-md px-2 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer text-[#8BA3CC] hover:text-[#E6EEFF]'}
              >
                DOSBox Setup
              </button>
            </div>

            {activeTab === 'scenes' && (
              <ScenePanel
                activeSceneId={currentEntry.scene.id}
                onJumpToScene={handleJumpToScene}
              />
            )}
            {activeTab === 'code' && (
              <CodePanel
                onDownloadC={handleDownloadC}
                selectedSourceId={selectedCSourceId}
                onSelectSource={handleSelectCSource}
                isAnimationPlaying={isPlaying}
                onPlayAnimation={handlePlayAnimation}
              />
            )}
            {activeTab === 'dosbox' && <DosboxGuidePanel />}
          </aside>
        </div>
      </main>
    </div>
  );
}
