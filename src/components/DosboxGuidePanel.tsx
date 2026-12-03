export function DosboxGuidePanel() {
  return (
    <div className="flex flex-col gap-4 text-sm leading-relaxed text-[#B2C4E2]">
      <div className="rounded-lg border border-[#1E2D4D] bg-[#0A1020] p-4">
        <h2 className="text-sm font-semibold text-[#E6EEFF]">
          1. Save &amp; Mount in DOSBox
        </h2>
        <p className="mt-1.5 text-xs text-[#8BA3CC]">
          Download <span className="font-mono text-[#E6EEFF]">LASTSTAR.C</span> and place it inside
          your Turbo C source folder (for example <span className="font-mono">C:\TC\BIN</span>).
          Inside DOSBox, mount the drive and launch <span className="font-mono">TC.EXE</span>:
        </p>
        <pre className="mt-2.5 overflow-x-auto rounded-md border border-[#1E2D4D] bg-[#050811] p-2.5 font-mono text-xs text-[#A4DCF8]">
{`MOUNT C C:\\TURBOC
C:
CD \\TC\\BIN
TC.EXE LASTSTAR.C`}
        </pre>
      </div>

      <div className="rounded-lg border border-[#1E2D4D] bg-[#0A1020] p-4">
        <h2 className="text-sm font-semibold text-[#E6EEFF]">
          2. Enable the BGI Graphics Library
        </h2>
        <p className="mt-1.5 text-xs text-[#8BA3CC]">
          Turbo C disables BGI linking by default, which causes linker errors on{' '}
          <span className="font-mono">initgraph</span> and <span className="font-mono">circle</span>.
          Enable it before compiling:
        </p>
        <p className="mt-2 rounded-md border border-[#1E2D4D] bg-[#050811] px-3 py-2 font-mono text-xs text-[#E8DCB5]">
          Options -&gt; Linker -&gt; Libraries -&gt; [X] Graphics Library
        </p>
      </div>

      <div className="rounded-lg border border-[#1E2D4D] bg-[#0A1020] p-4">
        <h2 className="text-sm font-semibold text-[#E6EEFF]">
          3. EGAVGA.BGI, VGAMED &amp; Moonlight Palette
        </h2>
        <p className="mt-1.5 text-xs text-[#8BA3CC]">
          <span className="font-mono">findBGIPath()</span> automatically searches{' '}
          <span className="font-mono">C:\TURBOC3\BGI</span>,{' '}
          <span className="font-mono">C:\BGI</span>, <span className="font-mono">C:\TC\BGI</span>,
          and relative folders for <span className="font-mono">EGAVGA.BGI</span>, then initializes{' '}
          <span className="font-mono">VGA / VGAMED (640x350)</span> with two video pages and{' '}
          <span className="font-mono">initMoonlightPalette()</span> for flicker-free nocturnal
          rendering.
        </p>
      </div>

      <div className="rounded-lg border border-[#1E2D4D] bg-[#0A1020] p-4">
        <h2 className="text-sm font-semibold text-[#E6EEFF]">
          4. Compile &amp; Run Controls
        </h2>
        <ul className="mt-1.5 flex flex-col gap-1.5 text-xs text-[#8BA3CC]">
          <li>
            <span className="font-mono text-[#E6EEFF]">Alt + F9</span> — Compile{' '}
            <span className="font-mono">LASTSTAR.C</span>
          </li>
          <li>
            <span className="font-mono text-[#E6EEFF]">Ctrl + F9</span> — Run full 6-scene animation
          </li>
          <li>
            <span className="font-mono text-[#E6EEFF]">Space / Enter</span> — Skip to next scene
          </li>
          <li>
            <span className="font-mono text-[#E6EEFF]">Esc</span> — Exit graphics mode cleanly
          </li>
        </ul>
      </div>
    </div>
  );
}
