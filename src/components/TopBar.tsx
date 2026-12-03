import { Download, Music, Pause } from 'lucide-react';

export type StudioTab = 'scenes' | 'code' | 'dosbox';

interface TopBarProps {
  onSelectTab: (tab: StudioTab) => void;
  onDownloadC: () => void;
  isMusicPlaying: boolean;
  onToggleMusic: () => void;
}

export function TopBar({
  onSelectTab,
  onDownloadC,
  isMusicPlaying,
  onToggleMusic,
}: TopBarProps) {
  return (
    <header className="border-b border-[#1E2D4D] bg-[#060A14]/95">
      <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-4 px-6 py-4">
        <a
          href="#stage"
          className="text-lg font-bold tracking-tight text-[#E6EEFF] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C8DCFF]"
        >
          The Last Star
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-[#8BA3CC]"
        >
          <a
            href="#stage"
            className="hover:text-[#E6EEFF] transition-colors whitespace-nowrap shrink-0"
          >
            Animation
          </a>
          <button
            type="button"
            onClick={() => onSelectTab('scenes')}
            className="hover:text-[#E6EEFF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Storyline
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('code')}
            className="hover:text-[#E6EEFF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Turbo C Source
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('dosbox')}
            className="hover:text-[#E6EEFF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            DOSBox Guide
          </button>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleMusic}
            aria-pressed={isMusicPlaying}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isMusicPlaying
                ? 'border-[#93B8F7]/60 bg-[#93B8F7]/15 text-[#D6E4FF]'
                : 'border-[#2A3E68] bg-[#131E38] text-[#C8DCFF] hover:border-[#49669E] hover:text-white'
            }`}
          >
            {isMusicPlaying ? (
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Music className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">Clair de Lune</span>
          </button>

          <button
            type="button"
            onClick={onDownloadC}
            className="inline-flex items-center gap-2 rounded-lg bg-[#D6E4FF] px-3.5 sm:px-4 py-2 text-xs font-semibold text-[#060A14] hover:bg-[#EAF1FF] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8DCFF]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Download LASTSTAR.C</span>
            <span className="sm:hidden">LASTSTAR.C</span>
          </button>
        </div>
      </div>
    </header>
  );
}
