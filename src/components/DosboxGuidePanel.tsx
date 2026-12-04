export function DosboxGuidePanel() {
  return (
    <div className="flex flex-col gap-4 text-sm leading-relaxed text-[#B2C4E2]">
      <div className="rounded-lg border border-[#1E2D4D] bg-[#0A1020] p-4">
        <h2 className="text-sm font-semibold text-[#E6EEFF]">1. Download &amp; Open a C Source</h2>
        <p className="mt-1.5 text-xs text-[#8BA3CC]">
          The source viewer includes four separate files: <span className="font-mono text-[#E6EEFF]">LASTSTAR.C</span> for
          the Combinations full-detail edition, <span className="font-mono text-[#E6EEFF]">LASTSTAR_COMPACT.C</span> for
          the simplified edition, <span className="font-mono text-[#E6EEFF]">LASTMIN.C</span> for the compressed
          reusable copy, and <span className="font-mono text-[#E6EEFF]">LASTENH.C</span> for the enhanced textured
          compressed edition. Choose one in the C Source tab, download it, and place it in
          your Turbo C folder (for example <span className="font-mono">C:\TC\BIN</span>).
        </p>
        <pre className="mt-2.5 overflow-x-auto rounded-md border border-[#1E2D4D] bg-[#050811] p-2.5 font-mono text-xs text-[#A4DCF8]">
MOUNT C C:\TURBOC
C:
CD \TC\BIN
TC.EXE
        </pre>
        <p className="mt-2 text-xs text-[#8BA3CC]">
          In Turbo C, open the downloaded file with <span className="font-mono">File -&gt; Open</span>.
          Compile the selected file, not multiple files at once.
        </p>
      </div>

      <div className="rounded-lg border border-[#1E2D4D] bg-[#0A1020] p-4">
        <h2 className="text-sm font-semibold text-[#E6EEFF]">2. Enable the BGI Graphics Library</h2>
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
        <h2 className="text-sm font-semibold text-[#E6EEFF]">3. EGAVGA.BGI &amp; VGA Mode</h2>
        <p className="mt-1.5 text-xs text-[#8BA3CC]">
          All four versions search common BGI folders for <span className="font-mono">EGAVGA.BGI</span>,
          then initialize <span className="font-mono">VGA / VGAMED (640x350)</span> with two
          video pages for page-flipped drawing.
        </p>
      </div>

      <div className="rounded-lg border border-[#1E2D4D] bg-[#0A1020] p-4">
        <h2 className="text-sm font-semibold text-[#E6EEFF]">4. Compile &amp; Run Controls</h2>
        <ul className="mt-1.5 flex flex-col gap-1.5 text-xs text-[#8BA3CC]">
          <li><span className="font-mono text-[#E6EEFF]">Alt + F9</span> — Compile the open source file</li>
          <li><span className="font-mono text-[#E6EEFF]">Ctrl + F9</span> — Run the animation</li>
          <li><span className="font-mono text-[#E6EEFF]">Space / Enter</span> — Skip to next scene</li>
          <li><span className="font-mono text-[#E6EEFF]">Esc</span> — Exit graphics mode cleanly</li>
        </ul>
      </div>
    </div>
  );
}
