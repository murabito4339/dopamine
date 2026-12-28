import { useState, type ReactNode } from 'react';
import type { FrameKind } from '../engine/types';
import {
  COMMON_TOOL_GROUPS,
  FRAME_OPTIONS,
  TOOL_FIELDS,
  type ToolGroup,
  type ToolType,
} from './tools';

interface ToolPaletteProps {
  activeTool: ToolType;
  onChangeTool: (tool: ToolType) => void;
  frameKind: FrameKind;
  onChangeFrame: (kind: FrameKind) => void;
}

/** 左サイドのツールパレット。共通の操作の下に、物理の分野ごとに折りたためる */
export function ToolPalette({
  activeTool,
  onChangeTool,
  frameKind,
  onChangeFrame,
}: ToolPaletteProps) {
  const renderGroup = (group: ToolGroup) => (
    <Group key={group.title} label={group.title} showLabel>
      {group.tools.map((tool) => (
        <PaletteButton
          key={tool.id}
          label={tool.label}
          glyph={tool.glyph}
          hint={tool.hint}
          active={activeTool === tool.id}
          danger={tool.id === 'delete'}
          onClick={() => onChangeTool(tool.id)}
        />
      ))}
    </Group>
  );

  return (
    <nav
      aria-label="ツール"
      className="flex shrink-0 gap-3 overflow-x-auto border-b border-white/10 bg-[#0c0f16] px-2 py-2 md:w-50 md:flex-col md:gap-0 md:overflow-x-hidden md:overflow-y-auto md:border-r md:border-b-0 md:px-2.5 md:py-3"
    >
      {COMMON_TOOL_GROUPS.map(renderGroup)}

      <Field title="座標系" accent="text-emerald-300">
        <Group label="座標系">
          {FRAME_OPTIONS.map((opt) => (
            <PaletteButton
              key={opt.kind}
              label={opt.label}
              glyph={opt.glyph}
              hint={opt.hint}
              active={frameKind === opt.kind}
              tone="emerald"
              onClick={() => onChangeFrame(opt.kind)}
            />
          ))}
        </Group>
      </Field>

      {TOOL_FIELDS.map((field) => (
        <Field key={field.title} title={field.title} accent={field.accent}>
          {field.groups.map(renderGroup)}
        </Field>
      ))}
    </nav>
  );
}

/** 分野の大見出し。クリックで開閉する */
function Field({
  title,
  accent,
  children,
}: {
  title: string;
  accent: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(true);
  return (
    <section className="flex shrink-0 items-center gap-3 border-l border-white/10 pl-3 md:mb-1 md:block md:border-t md:border-l-0 md:pt-2 md:pl-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex items-center justify-between gap-1.5 rounded px-1 py-1 whitespace-nowrap hover:bg-white/5 md:mb-1 md:w-full"
      >
        <span className={`text-xs font-semibold ${accent}`}>{title}</span>
        <span aria-hidden className={`text-[9px] text-slate-500 ${open ? '' : '-rotate-90'}`}>
          ▼
        </span>
      </button>
      {open && <div className="flex gap-3 md:block">{children}</div>}
    </section>
  );
}

function Group({
  label,
  showLabel = false,
  children,
}: {
  label: string;
  showLabel?: boolean;
  children: ReactNode;
}) {
  return (
    <div role="group" aria-label={label} className="shrink-0 md:mb-2.5">
      {showLabel && (
        <h3 className="mb-1 hidden px-1 text-[10px] font-semibold tracking-widest text-slate-500 md:block">
          {label}
        </h3>
      )}
      <div className="flex gap-1 md:grid md:grid-cols-2">{children}</div>
    </div>
  );
}

function PaletteButton({
  label,
  glyph,
  hint,
  active,
  danger = false,
  tone = 'sky',
  onClick,
}: {
  label: string;
  glyph: string;
  hint: string;
  active: boolean;
  danger?: boolean;
  tone?: 'sky' | 'emerald';
  onClick: () => void;
}) {
  const activeClass = danger
    ? 'bg-rose-500/80 text-white'
    : tone === 'emerald'
      ? 'bg-emerald-400/20 text-emerald-200 ring-1 ring-emerald-400/50'
      : 'bg-sky-500 text-slate-950 shadow-[0_0_12px_rgba(56,189,248,0.35)]';
  return (
    <button
      type="button"
      title={hint}
      aria-pressed={active}
      onClick={onClick}
      className={`flex items-center gap-1.5 rounded-md px-1.5 ${label.length >= 5 ? 'md:col-span-2' : ''} py-1.5 text-left text-xs whitespace-nowrap transition ${
        active ? activeClass : 'text-slate-300 hover:bg-white/8'
      }`}
    >
      <span
        aria-hidden
        className={`w-3.5 text-center text-[13px] leading-none ${
          active ? '' : danger ? 'text-rose-400' : 'text-slate-500'
        }`}
      >
        {glyph}
      </span>
      <span className="truncate">{label}</span>
    </button>
  );
}
