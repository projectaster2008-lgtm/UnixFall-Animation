import { useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, Play } from 'lucide-react';
import { LAST_STAR_C_SOURCES } from '../c_code/lastStarSources';
import type { CSourceId } from '../c_code/lastStarSources';

interface CodePanelProps {
  onDownloadC: () => void;
  selectedSourceId: CSourceId;
  onSelectSource: (sourceId: CSourceId) => void;
  isAnimationPlaying?: boolean;
  onPlayAnimation?: () => void;
}

export function CodePanel({
  onDownloadC,
  selectedSourceId,
  onSelectSource,
  isAnimationPlaying = false,
  onPlayAnimation,
}: CodePanelProps) {
  const [copied, setCopied] = useState(false);
  const source = LAST_STAR_C_SOURCES[selectedSourceId];
  const [selectedAnchor, setSelectedAnchor] = useState<string>(source.sections[0].anchor);
  const activeAnchor = source.sections.some((s) => s.anchor === selectedAnchor)
    ? selectedAnchor
    : source.sections[0].anchor;
  const preRef = useRef<HTMLPreElement | null>(null);
  const lines = useMemo(() => source.source.split('\n'), [source.source]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(source.source);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleSourceChange = (sourceId: CSourceId) => {
    onSelectSource(sourceId);
    setSelectedAnchor(LAST_STAR_C_SOURCES[sourceId].sections[0].anchor);
    setCopied(false);
  };

  const handleJump = (anchor: string) => {
    setSelectedAnchor(anchor);
    const lineIndex = lines.findIndex((line) => line.includes(anchor));
    if (lineIndex >= 0 && preRef.current) {
      preRef.current.scrollTop = Math.max(0, lineIndex * 18 - 16);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="c-source-version" className="sr-only">Select C source edition</label>
        <select
          id="c-source-version"
          value={selectedSourceId}
          onChange={(event) => handleSourceChange(event.target.value as CSourceId)}
          className="min-w-0 flex-1 rounded-lg border border-[#2A3E68] bg-[#060A14] px-2.5 py-1.5 font-mono text-xs text-[#E6EEFF] focus-visible:outline-2 focus-visible:outline-[#C8DCFF]"
        >
          {Object.values(LAST_STAR_C_SOURCES).map((entry) => (
            <option key={entry.id} value={entry.id}>
              {entry.label}
            </option>
          ))}
        </select>

        <label htmlFor="c-jump-select" className="sr-only">Jump to C function</label>
        <select
          id="c-jump-select"
          value={activeAnchor}
          onChange={(event) => handleJump(event.target.value)}
          className="min-w-0 flex-1 rounded-lg border border-[#2A3E68] bg-[#060A14] px-2.5 py-1.5 font-mono text-xs text-[#E6EEFF] focus-visible:outline-2 focus-visible:outline-[#C8DCFF]"
        >
          {source.sections.map((section) => (
            <option key={section.anchor} value={section.anchor}>
              {section.label}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-[#8BA3CC]">{source.description}</div>
        <div className="flex flex-wrap items-center gap-2">
          {onPlayAnimation && (
            <a
              href="#stage"
              onClick={onPlayAnimation}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#93B8F7]/50 bg-[#172442] px-3 py-1.5 text-xs font-medium text-[#D6E4FF] hover:border-[#C8DCFF] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              {isAnimationPlaying ? 'Playing on Stage' : 'Play on Stage'}
            </a>
          )}

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A3E68] bg-[#131E38] px-3 py-1.5 text-xs font-medium text-[#C8DCFF] hover:border-[#49669E] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#6AB29C]" aria-hidden="true" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy Code
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onDownloadC}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#D6E4FF] px-3 py-1.5 text-xs font-semibold text-[#060A14] hover:bg-[#EAF1FF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            {source.filename}
          </button>
        </div>
      </div>

      <div className="text-xs text-[#8BA3CC]">
        Borland Turbo C++ 3.0 · C89 syntax · {lines.length} lines ·{' '}
        <span className="font-mono">&lt;graphics.h&gt;</span>
      </div>

      <pre
        ref={preRef}
        className="h-[460px] overflow-auto rounded-lg border border-[#1E2D4D] bg-[#050811] p-3 font-mono text-[11.5px] leading-[18px] text-[#C8DCFF]"
      >
        <code>
          {lines.map((line, index) => (
            <div key={index} className="flex gap-3">
              <span className="w-8 shrink-0 select-none text-right tabular-nums text-[#4E648C]">
                {index + 1}
              </span>
              <span className="whitespace-pre text-[#D6E4FF]">{line || ' '}</span>
            </div>
          ))}
        </code>
      </pre>
    </div>
  );
}
