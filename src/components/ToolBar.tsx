import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import type { PresetMeta } from '../engine/presets';
import { PresetIndex } from './PresetIndex';

export type RenderFlagKey =
  | 'showGrid'
  | 'showTrails'
  | 'showVectors'
  | 'showForces'
  | 'showLabels'
  | 'showFields'
  | 'showFieldLines'
  | 'showEquipotentials'
  | 'showCurrent';

interface ToolBarProps {
  onClearTrails: () => void;
  presets: readonly PresetMeta[];
  currentPresetId: string | null;
  /** 表示中のプリセット、または読み込んだファイルの名前 */
  title: string;
  onSelectPreset: (id: string) => void;
  renderFlags: Record<RenderFlagKey, boolean>;
  onToggleOption: (key: RenderFlagKey) => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
}

const VIEW_OPTIONS: { key: RenderFlagKey; label: string }[] = [
  { key: 'showGrid', label: '方眼と目盛り' },
  { key: 'showTrails', label: '軌跡' },
  { key: 'showVectors', label: '速度ベクトル' },
  { key: 'showForces', label: '力の矢印' },
  { key: 'showLabels', label: 'ラベル' },
  { key: 'showFields', label: '電場・磁場・座標系' },
  { key: 'showFieldLines', label: '電気力線・磁力線' },
  { key: 'showEquipotentials', label: '等電位線' },
  { key: 'showCurrent', label: '電流の流れ' },
];

/** 上部: プリセットの目次 / 表示 / ファイル */
export function ToolBar({
  onClearTrails,
  presets,
  currentPresetId,
  title,
  onSelectPreset,
  renderFlags,
  onToggleOption,
  onExportJson,
  onImportJson,
}: ToolBarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportJson(file);
      e.target.value = '';
    }
  };

  return (
    <header className="relative flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-ink bg-panel px-3 py-2">
      <h1 className="shrink-0 text-[17px] font-bold md:w-[196px]">
        DOPA
        <span className="ml-2 hidden text-[12px] font-normal text-ink-soft sm:inline">
          物理サンドボックス
        </span>
      </h1>

      <PresetIndex
        presets={presets}
        currentPresetId={currentPresetId}
        title={title}
        onSelect={onSelectPreset}
      />

      <div className="ml-auto flex gap-2">
        <Dropdown label="表示">
          {VIEW_OPTIONS.map((opt) => (
            <label
              key={opt.key}
              className="flex cursor-pointer items-center gap-2.5 px-3 py-1.5 text-[12px] whitespace-nowrap hover:bg-hover"
            >
              <input
                type="checkbox"
                checked={renderFlags[opt.key]}
                onChange={() => onToggleOption(opt.key)}
              />
              {opt.label}
            </label>
          ))}
          <MenuButton onClick={onClearTrails} separated>
            軌跡を消す
          </MenuButton>
        </Dropdown>

        <Dropdown label="ファイル">
          <MenuButton onClick={onExportJson}>JSON で保存</MenuButton>
          <MenuButton onClick={() => fileInputRef.current?.click()}>JSON を読み込む…</MenuButton>
        </Dropdown>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json"
          onChange={handleFileChange}
          className="hidden"
        />
      </div>
    </header>
  );
}

function MenuButton({
  children,
  onClick,
  separated = false,
}: {
  children: ReactNode;
  onClick: () => void;
  separated?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`block w-full px-3 py-2 text-left text-[12px] whitespace-nowrap hover:bg-hover ${
        separated ? 'border-t border-rule' : ''
      }`}
    >
      {children}
    </button>
  );
}

function Dropdown({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`px-2.5 py-1.5 text-[12px] ${open ? 'bg-ink text-paper' : 'hover:bg-hover'}`}
      >
        {label}
      </button>
      {open && (
        <div
          className="absolute top-full right-0 z-30 mt-1 min-w-44 border border-ink bg-paper"
          onClick={(e) => {
            // ボタン操作（チェックボックス以外）ではメニューを閉じる
            if ((e.target as HTMLElement).tagName === 'BUTTON') setOpen(false);
          }}
        >
          {children}
        </div>
      )}
    </div>
  );
}
