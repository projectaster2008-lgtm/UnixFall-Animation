import { useMemo, useRef, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { LAST_STAR_C_FILENAME, LAST_STAR_C_SOURCE } from '../c_code/lastStarCSource';

interface CodePanelProps {
  onDownloadC: () => void;
}

const C_SECTIONS = [
  { label: 'beginFrame() / endFrame()', anchor: 'void beginFrame(void)' },
  { label: 'findBGIPath()', anchor: 'int findBGIPath(char *path)' },
  { label: 'initMoonlightPalette()', anchor: 'void initMoonlightPalette(void)' },
  { label: 'initWorldData()', anchor: 'void initWorldData(void)' },
  { label: 'drawScene1()', anchor: 'void drawScene1(void)' },
  { label: 'drawScene2()', anchor: 'void drawScene2(void)' },
  { label: 'drawScene3()', anchor: 'void drawScene3(void)' },
  { label: 'drawScene4()', anchor: 'void drawScene4(void)' },
  { label: 'drawScene5()', anchor: 'void drawScene5(void)' },
  { label: 'drawScene6()', anchor: 'void drawScene6(void)' },
  { label: 'drawEndScreen()', anchor: 'void drawEndScreen(void)' },
  { label: 'main()', anchor: 'int main(void)' },
] as const;

export function CodePanel({ onDownloadC }: CodePanelProps) {
  const [copied, setCopied] = useState(false);
  const [selectedAnchor, setSelectedAnchor] = useState<string>(C_SECTIONS[0].anchor);
  const preRef = useRef<HTMLPreElement | null>(null);

  const lines = useMemo(() => LAST_STAR_C_SOURCE.split('\n'), []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(LAST_STAR_C_SOURCE);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleJump = (anchor: string) => {
    setSelectedAnchor(anchor);
    const lineIdx = lines.findIndex((line) => line.includes(anchor));
    if (lineIdx >= 0 && preRef.current) {
      const lineHeight = 18;
      preRef.current.scrollTop = Math.max(0, lineIdx * lineHeight - 16);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <label htmlFor="c-jump-select" className="sr-only">
            Jump to C function
          </label>
          <select
            id="c-jump-select"
            value={selectedAnchor}
            onChange={(e) => handleJump(e.target.value)}
            className="rounded-lg border border-[#2A3E68] bg-[#060A14] px-2.5 py-1.5 font-mono text-xs text-[#E6EEFF] focus-visible:outline-2 focus-visible:outline-[#C8DCFF]"
          >
            {C_SECTIONS.map((sec) => (
              <option key={sec.anchor} value={sec.anchor}>
                {sec.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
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
            {LAST_STAR_C_FILENAME}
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
