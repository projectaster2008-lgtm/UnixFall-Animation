import { useEffect, useId, useRef, useState } from 'react';
import { Music, Pause, Play, Volume2, VolumeX } from 'lucide-react';

const YOUTUBE_VIDEO_ID = 'WNcsUNKlAKw';

interface YTPlayer {
  playVideo: () => void;
  pauseVideo: () => void;
  mute: () => void;
  unMute: () => void;
  setVolume: (volume: number) => void;
  destroy: () => void;
}

interface YTNamespace {
  Player: new (
    elementId: string | HTMLElement,
    options: {
      videoId: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: () => void;
        onStateChange?: (event: { data: number }) => void;
      };
    }
  ) => YTPlayer;
  PlayerState?: {
    PLAYING: number;
    PAUSED: number;
    ENDED: number;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface MusicPlayerProps {
  isAnimationPlaying: boolean;
  playSignal: number;
  toggleSignal: number;
  onMusicPlayingChange?: (playing: boolean) => void;
}

export function MusicPlayer({
  isAnimationPlaying,
  playSignal,
  toggleSignal,
  onMusicPlayingChange,
}: MusicPlayerProps) {
  const playerHostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(65);
  const [syncWithStage, setSyncWithStage] = useState(true);
  const playerElementId = useId().replace(/:/g, '-');

  const isAnimationPlayingRef = useRef(isAnimationPlaying);
  const syncWithStageRef = useRef(syncWithStage);
  const volumeRef = useRef(volume);
  const isMusicPlayingRef = useRef(isMusicPlaying);
  const userPausedRef = useRef(false);

  useEffect(() => {
    isAnimationPlayingRef.current = isAnimationPlaying;
  }, [isAnimationPlaying]);

  useEffect(() => {
    syncWithStageRef.current = syncWithStage;
  }, [syncWithStage]);

  useEffect(() => {
    volumeRef.current = volume;
  }, [volume]);

  useEffect(() => {
    isMusicPlayingRef.current = isMusicPlaying;
  }, [isMusicPlaying]);

  useEffect(() => {
    onMusicPlayingChange?.(isMusicPlaying);
  }, [isMusicPlaying, onMusicPlayingChange]);

  useEffect(() => {
    let mounted = true;

    const initPlayer = () => {
      if (!mounted || !playerHostRef.current || !window.YT?.Player || playerRef.current) return;

      playerRef.current = new window.YT.Player(playerHostRef.current, {
        videoId: YOUTUBE_VIDEO_ID,
        playerVars: {
          autoplay: isAnimationPlayingRef.current ? 1 : 0,
          controls: 1,
          loop: 1,
          playlist: YOUTUBE_VIDEO_ID,
          playsinline: 1,
          rel: 0,
          modestbranding: 1,
          enablejsapi: 1,
        },
        events: {
          onReady: () => {
            if (!mounted) return;
            setIsReady(true);
            try {
              playerRef.current?.setVolume(volumeRef.current);
              if (
                isAnimationPlayingRef.current &&
                syncWithStageRef.current &&
                !userPausedRef.current
              ) {
                playerRef.current?.playVideo();
              }
            } catch {
              // Ignore player API timing errors
            }
          },
          onStateChange: (event) => {
            if (!mounted) return;
            // 1 = PLAYING, 2 = PAUSED, 0 = ENDED
            if (event.data === 1) {
              setIsMusicPlaying(true);
            } else if (event.data === 2 || event.data === 0) {
              setIsMusicPlaying(false);
            }
          },
        },
      });
    };

    if (window.YT?.Player) {
      initPlayer();
    } else {
      const prevCallback = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prevCallback?.();
        initPlayer();
      };

      const existingScript = document.querySelector(
        'script[src="https://www.youtube.com/iframe_api"]'
      );
      if (!existingScript) {
        const tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        tag.async = true;
        document.head.appendChild(tag);
      }
    }

    return () => {
      mounted = false;
      try {
        playerRef.current?.destroy();
      } catch {
        // Ignore cleanup errors
      }
      playerRef.current = null;
    };
  }, []);

  // Reset manual-pause lock when stage playback explicitly starts/restarts
  useEffect(() => {
    if (playSignal > 0 && isAnimationPlaying) {
      userPausedRef.current = false;
    }
  }, [playSignal, isAnimationPlaying]);

  // Automatically follow stage play/pause state whenever Sync with Stage is active
  useEffect(() => {
    if (!isReady || !playerRef.current || !syncWithStage) return;
    try {
      if (isAnimationPlaying) {
        if (!userPausedRef.current) {
          playerRef.current.playVideo();
        }
      } else {
        playerRef.current.pauseVideo();
      }
    } catch {
      // Browser autoplay restriction until user interacts with controls
    }
  }, [isAnimationPlaying, playSignal, isReady, syncWithStage]);

  // If browser blocked unmuted autoplay on initial load, start automatically on first user gesture
  useEffect(() => {
    if (!isReady || !isAnimationPlaying || !syncWithStage || isMusicPlaying || userPausedRef.current) {
      return;
    }
    const unlockAutoplay = () => {
      if (
        !playerRef.current ||
        !isAnimationPlayingRef.current ||
        !syncWithStageRef.current ||
        isMusicPlayingRef.current ||
        userPausedRef.current
      ) {
        return;
      }
      try {
        playerRef.current.setVolume(volumeRef.current);
        playerRef.current.playVideo();
      } catch {
        // Ignore
      }
    };
    window.addEventListener('pointerdown', unlockAutoplay, { once: true });
    window.addEventListener('keydown', unlockAutoplay, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlockAutoplay);
      window.removeEventListener('keydown', unlockAutoplay);
    };
  }, [isReady, isAnimationPlaying, syncWithStage, isMusicPlaying]);

  const handleToggleMusic = () => {
    const player = playerRef.current;
    if (!player) return;
    try {
      if (isMusicPlaying) {
        userPausedRef.current = true;
        player.pauseVideo();
        setIsMusicPlaying(false);
      } else {
        userPausedRef.current = false;
        if (isMuted) {
          player.unMute();
          setIsMuted(false);
        }
        player.setVolume(volume);
        player.playVideo();
        setIsMusicPlaying(true);
      }
    } catch {
      // Ignore if player not yet interactive
    }
  };

  useEffect(() => {
    if (toggleSignal === 0) return;
    handleToggleMusic();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toggleSignal]);

  const handleToggleMute = () => {
    const player = playerRef.current;
    if (!player) return;
    try {
      if (isMuted) {
        player.unMute();
        setIsMuted(false);
      } else {
        player.mute();
        setIsMuted(true);
      }
    } catch {
      // Ignore
    }
  };

  const handleVolumeChange = (nextVol: number) => {
    setVolume(nextVol);
    const player = playerRef.current;
    if (!player) return;
    try {
      player.setVolume(nextVol);
      if (nextVol > 0 && isMuted) {
        player.unMute();
        setIsMuted(false);
      }
    } catch {
      // Ignore
    }
  };

  return (
    <section
      id="soundtrack"
      aria-label="Background soundtrack"
      className="rounded-xl border border-[#1E2D4D] bg-[#0D1426] p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
    >
      <div className="w-full flex flex-col gap-2.5 flex-1 min-w-0">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#2A3E68] bg-[#131E38] text-[#C8DCFF]">
            <Music className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[#E6EEFF] truncate">
              Clair de Lune — Claude Debussy
            </h2>
            <p className="text-xs text-[#8BA3CC] truncate">
              Background soundtrack for the moonlight animation
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleToggleMusic}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#D6E4FF] px-3 py-1.5 text-xs font-semibold text-[#060A14] hover:bg-[#EAF1FF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isMusicPlaying ? (
              <>
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                Pause Music
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                Play Music
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={isMuted ? 'Unmute background music' : 'Mute background music'}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A3E68] bg-[#131E38] px-2.5 py-1.5 text-xs font-medium text-[#C8DCFF] hover:border-[#49669E] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isMuted ? (
              <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{isMuted ? 'Muted' : 'Audio'}</span>
          </button>

          <label className="flex items-center gap-2 text-xs text-[#8BA3CC]">
            <span className="sr-only">Music volume</span>
            <input
              type="range"
              min={0}
              max={100}
              value={isMuted ? 0 : volume}
              onChange={(e) => handleVolumeChange(Number(e.target.value))}
              className="w-20 accent-[#C8DCFF] cursor-pointer"
            />
          </label>

          <button
            type="button"
            onClick={() => setSyncWithStage((s) => !s)}
            aria-pressed={syncWithStage}
            className={`inline-flex items-center rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              syncWithStage
                ? 'border-[#93B8F7]/60 bg-[#93B8F7]/15 text-[#D6E4FF]'
                : 'border-[#2A3E68] bg-[#131E38] text-[#8BA3CC] hover:text-[#E6EEFF]'
            }`}
          >
            Sync with Stage
          </button>
        </div>
      </div>

      {/* Compact YouTube player kept visible so playback controls and API work reliably */}
      <div className="w-[192px] h-[108px] shrink-0 overflow-hidden rounded-lg border border-[#2A3E68] bg-[#060A14]">
        <div id={playerElementId} ref={playerHostRef} className="h-full w-full" />
      </div>
    </section>
  );
}
