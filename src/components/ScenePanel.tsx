import {
  BGI_PALETTE_RGB,
  BgiColor,
  SCENES,
  SceneId,
  TIMELINE,
} from '../animation/timeline';

interface ScenePanelProps {
  activeSceneId: SceneId;
  onJumpToScene: (sceneId: SceneId) => void;
}

const BGI_COLOR_NAMES: Record<BgiColor, string> = {
  [BgiColor.BLACK]: 'BLACK',
  [BgiColor.BLUE]: 'BLUE',
  [BgiColor.GREEN]: 'GREEN',
  [BgiColor.CYAN]: 'CYAN',
  [BgiColor.RED]: 'RED',
  [BgiColor.MAGENTA]: 'MAGENTA',
  [BgiColor.BROWN]: 'BROWN',
  [BgiColor.LIGHTGRAY]: 'LIGHTGRAY',
  [BgiColor.DARKGRAY]: 'DARKGRAY',
  [BgiColor.LIGHTBLUE]: 'LIGHTBLUE',
  [BgiColor.LIGHTGREEN]: 'LIGHTGREEN',
  [BgiColor.LIGHTCYAN]: 'LIGHTCYAN',
  [BgiColor.LIGHTRED]: 'LIGHTRED',
  [BgiColor.LIGHTMAGENTA]: 'LIGHTMAGENTA',
  [BgiColor.YELLOW]: 'YELLOW',
  [BgiColor.WHITE]: 'WHITE',
};

export function ScenePanel({ activeSceneId, onJumpToScene }: ScenePanelProps) {
  return (
    <div className="flex flex-col gap-4">
      <div
        className="flex max-h-[430px] flex-col gap-2 overflow-y-auto pr-1"
        role="list"
        aria-label="Storyline chapters"
      >
        {TIMELINE.map(({ scene }) => {
          const isActive = scene.id === activeSceneId;
          return (
            <button
              key={scene.id}
              type="button"
              onClick={() => onJumpToScene(scene.id)}
              className={`w-full rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                isActive
                  ? 'border-[#93B8F7]/60 bg-[#14203B]'
                  : 'border-[#1E2D4D] bg-[#0A1020] hover:border-[#344B7A] hover:bg-[#111B33]'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <span
                  className={`text-xs font-medium ${
                    isActive ? 'text-[#C8DCFF]' : 'text-[#8BA3CC]'
                  }`}
                >
                  {scene.numberLabel}
                </span>
                <span className="font-mono text-[11px] tabular-nums text-[#6D85AD]">
                  {scene.durationFrames}f
                </span>
              </div>
              <div className="mt-0.5 text-sm font-semibold text-[#E6EEFF]">{scene.title}</div>
              <p className="mt-0.5 line-clamp-1 text-xs leading-relaxed text-[#9BB0D4]">
                {scene.summary}
              </p>
            </button>
          );
        })}
      </div>

      {/* Moonlight 16-Color BGI Palette Swatches */}
      <div className="border-t border-[#1E2D4D] pt-4">
        <div className="mb-2.5 flex items-center justify-between text-xs text-[#8BA3CC]">
          <span className="font-medium text-[#C8DCFF]">Moonlight 16-Color Palette</span>
          <span className="font-mono">640 x 480</span>
        </div>
        <div className="grid grid-cols-8 gap-1.5">
          {(Object.keys(BGI_PALETTE_RGB) as unknown as BgiColor[]).map((colorKey) => {
            const idx = Number(colorKey) as BgiColor;
            const [r, g, b] = BGI_PALETTE_RGB[idx];
            return (
              <div
                key={idx}
                title={`${idx}: ${BGI_COLOR_NAMES[idx]}`}
                className="flex flex-col items-center gap-1"
              >
                <div
                  className="h-5 w-full rounded border border-[#2A3E68]"
                  style={{ backgroundColor: `rgb(${r}, ${g}, ${b})` }}
                />
                <span className="font-mono text-[10px] tabular-nums text-[#6D85AD]">{idx}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="text-xs text-[#6D85AD]">
        {SCENES.length} chapters · Select any scene to jump directly in the viewport.
      </div>
    </div>
  );
}
