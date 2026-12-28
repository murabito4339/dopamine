import { useState, type ReactNode } from 'react';
import type { FrameKind } from '../engine/types';
import { FrameIcon, ToolIcon } from './icons';
import {
  COMMON_TOOLS,
  FRAME_OPTIONS,
  TOOL_FIELDS,
  type ToolMeta,
  type ToolType,
} from './tools';

interface ToolPaletteProps {
  activeTool: ToolType;
  onChangeTool: (tool: ToolType) => void;
  frameKind: FrameKind;
  onChangeFrame: (kind: FrameKind) => void;
}

/** 左のツール一覧。共通の操作の下に、物理の分野ごとに折りたためる */
export function ToolPalette({
  activeTool,
  onChangeTool,
  frameKind,
  onChangeFrame,
}: ToolPaletteProps) {
  const renderTool = (tool: ToolMeta) => (
    <Tile
      key={tool.id}
      label={tool.label}
      hint={tool.hint}
      active={activeTool === tool.id}
      icon={<ToolIcon tool={tool.id} />}
      onClick={() => onChangeTool(tool.id)}
    />
  );

  return (
    <nav
      aria-label="ツール"
      className="flex shrink-0 overflow-x-auto border-b border-ink bg-panel md:block md:w-[212px] md:overflow-x-hidden md:overflow-y-auto md:border-r md:border-b-0"
    >
      <div className="flex px-2 py-1.5 md:grid md:grid-cols-3 md:py-2">
        {COMMON_TOOLS.map(renderTool)}
      </div>

      <Field title="座標系">
        <Group>
          {FRAME_OPTIONS.map((opt) => (
            <Tile
              key={opt.kind}
              label={opt.label}
              hint={opt.hint}
              active={frameKind === opt.kind}
              icon={<FrameIcon kind={opt.kind} />}
              onClick={() => onChangeFrame(opt.kind)}
            />
          ))}
        </Group>
      </Field>

      {TOOL_FIELDS.map((field) => (
        <Field key={field.title} title={field.title}>
          {field.groups.map((group) => (
            <Group key={group.title} title={group.title}>
              {group.tools.map(renderTool)}
            </Group>
          ))}
        </Field>
      ))}
    </nav>
  );
}

/** 分野の見出し。クリックで開閉する */
function Field({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <section className="flex shrink-0 border-l border-ink md:block md:border-t md:border-l-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex items-center justify-between gap-1 px-2 text-[13px] font-bold whitespace-nowrap hover:bg-hover md:w-full md:px-3 md:py-2"
      >
        {title}
        <span aria-hidden className="text-ink-soft">
          {open ? '−' : '+'}
        </span>
      </button>
      {open && <div className="flex md:block md:pb-2">{children}</div>}
    </section>
  );
}

function Group({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={title} className="shrink-0 px-2 py-1.5 md:py-0">
      {title && <h3 className="hidden px-1 pt-1.5 text-[11px] text-ink-soft md:block">{title}</h3>}
      <div className="flex md:grid md:grid-cols-3">{children}</div>
    </div>
  );
}

function Tile({
  label,
  hint,
  active,
  icon,
  onClick,
}: {
  label: string;
  hint: string;
  active: boolean;
  icon: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={hint}
      aria-pressed={active}
      onClick={onClick}
      className={`flex w-16 shrink-0 flex-col items-center gap-1 px-0.5 pt-1.5 pb-1 text-[11px] leading-tight whitespace-nowrap md:w-auto ${
        active ? 'bg-ink text-paper' : 'hover:bg-hover'
      }`}
    >
      {icon}
      {label}
    </button>
  );
}
