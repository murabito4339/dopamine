import { TOOL_GROUPS, type ToolType } from './tools';

interface ToolPaletteProps {
  activeTool: ToolType;
  onChangeTool: (tool: ToolType) => void;
}

/** 左サイドのツールパレット（カテゴリ別） */
export function ToolPalette({ activeTool, onChangeTool }: ToolPaletteProps) {
  return (
    <nav
      aria-label="ツール"
      className="flex shrink-0 gap-3 overflow-x-auto border-b border-white/10 bg-[#0c0f16] px-2 py-2 md:w-44 md:flex-col md:gap-0 md:overflow-x-hidden md:overflow-y-auto md:border-r md:border-b-0 md:px-2.5 md:py-3"
    >
      {TOOL_GROUPS.map((group) => (
        <section key={group.title} className="shrink-0 md:mb-3">
          <h2 className="mb-1 hidden px-1 text-[10px] font-semibold tracking-widest text-slate-500 md:block">
            {group.title}
          </h2>
          <div className="flex gap-1 md:grid md:grid-cols-2">
            {group.tools.map((tool) => {
              const active = activeTool === tool.id;
              const danger = tool.id === 'delete';
              const wide = tool.label.length >= 5;
              return (
                <button
                  key={tool.id}
                  type="button"
                  title={tool.hint}
                  aria-pressed={active}
                  onClick={() => onChangeTool(tool.id)}
                  className={`flex items-center gap-1.5 rounded-md px-2 ${wide ? 'md:col-span-2' : ''} py-1.5 text-left text-xs whitespace-nowrap transition ${
                    active
                      ? danger
                        ? 'bg-rose-500/80 text-white'
                        : 'bg-sky-500 text-slate-950 shadow-[0_0_12px_rgba(56,189,248,0.35)]'
                      : 'text-slate-300 hover:bg-white/8'
                  }`}
                >
                  <span
                    aria-hidden
                    className={`w-3.5 text-center text-[13px] leading-none ${
                      active ? '' : danger ? 'text-rose-400' : 'text-slate-500'
                    }`}
                  >
                    {tool.glyph}
                  </span>
                  <span className="truncate">{tool.label}</span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </nav>
  );
}
