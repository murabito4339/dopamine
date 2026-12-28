import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { PRESET_CATEGORIES, PRESET_CATEGORY_LABELS, type PresetMeta } from '../engine/presets';

export type RenderFlagKey = 'showGrid' | 'showTrails' | 'showVectors' | 'showLabels' | 'showFields';

interface ToolBarProps {
  isPlaying: boolean;
  onTogglePlay: () => void;
  onStepFrame: () => void;
  onReset: () => void;
  onClearTrails: () => void;
  presets: PresetMeta[];
  currentPresetId: string;
  onSelectPreset: (id: string) => void;
  renderFlags: Record<RenderFlagKey, boolean>;
  onToggleOption: (key: RenderFlagKey) => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
}

const VIEW_OPTIONS: { key: RenderFlagKey; label: string }[] = [
  { key: 'showGrid', label: 'グリッド' },
  { key: 'showTrails', label: '軌跡' },
  { key: 'showVectors', label: '速度ベクトル' },
  { key: 'showLabels', label: 'ラベル' },
  { key: 'showFields', label: '電場・磁場・座標系' },
];

/** 上部ヘッダー：プリセット / 再生操作 / 表示 / ファイル */
export function ToolBar({
  isPlaying,
  onTogglePlay,
  onStepFrame,
  onReset,
  onClearTrails,
  presets,
  currentPresetId,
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
    <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-white/10 bg-[#0d1017] px-3 py-2">
      {/* ロゴ + プリセット */}
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex shrink-0 items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-sky-400 shadow-[0_0_10px_#38bdf8]" />
          <h1 className="text-sm font-semibold tracking-wider text-slate-100">DOPA SANDBOX</h1>
        </div>

        <label className="flex min-w-0 items-center gap-2 text-[11px] text-slate-500">
          <span className="hidden shrink-0 sm:inline">プリセット</span>
          <select
            value={currentPresetId}
            onChange={(e) => onSelectPreset(e.target.value)}
            className="min-w-0 rounded-md border border-white/15 bg-slate-900 px-2.5 py-1 text-xs text-slate-200 outline-none focus:border-sky-400"
          >
            {PRESET_CATEGORIES.map((category) => (
              <optgroup key={category} label={PRESET_CATEGORY_LABELS[category]}>
                {presets
                  .filter((p) => p.category === category)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </label>
      </div>

      {/* 再生操作 */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onTogglePlay}
          title="Space キーでも切替"
          className={`w-24 rounded-md px-3 py-1 text-xs font-semibold transition ${
            isPlaying
              ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/50 hover:bg-amber-500/30'
              : 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/50 hover:bg-emerald-500/30'
          }`}
        >
          {isPlaying ? '⏸ 一時停止' : '▶ 再生'}
        </button>
        <HeaderButton onClick={onStepFrame} disabled={isPlaying} title="停止中に 1 フレーム進める">
          コマ送り
        </HeaderButton>
        <HeaderButton onClick={onReset} title="プリセットを初期状態に戻す">
          リセット
        </HeaderButton>
      </div>

      <div className="ml-auto flex items-center gap-1.5">
        {/* 表示メニュー */}
        <Dropdown label="表示">
          {VIEW_OPTIONS.map((opt) => (
            <label
              key={opt.key}
              className="flex cursor-pointer items-center justify-between gap-6 rounded px-2 py-1.5 text-xs text-slate-300 hover:bg-white/5"
            >
              {opt.label}
              <input
                type="checkbox"
                checked={renderFlags[opt.key]}
                onChange={() => onToggleOption(opt.key)}
                className="accent-sky-400"
              />
            </label>
          ))}
          <div className="my-1 h-px bg-white/10" />
          <button
            type="button"
            onClick={onClearTrails}
            className="w-full rounded px-2 py-1.5 text-left text-xs text-slate-300 hover:bg-white/5"
          >
            軌跡を消去
          </button>
        </Dropdown>

        {/* ファイル */}
        <Dropdown label="ファイル">
          <button
            type="button"
            onClick={onExportJson}
            className="w-full rounded px-2 py-1.5 text-left text-xs whitespace-nowrap text-slate-300 hover:bg-white/5"
          >
            JSON で保存
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full rounded px-2 py-1.5 text-left text-xs whitespace-nowrap text-slate-300 hover:bg-white/5"
          >
            JSON を読み込み…
          </button>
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

function HeaderButton({
  children,
  onClick,
  disabled,
  title,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  title?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className="rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-slate-300 transition hover:bg-white/10 disabled:opacity-40 disabled:hover:bg-white/5"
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
        className={`flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs transition ${
          open
            ? 'border-sky-400/50 bg-white/10 text-slate-100'
            : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
        }`}
      >
        {label}
        <span aria-hidden className="text-[9px] text-slate-500">
          ▼
        </span>
      </button>
      {open && (
        <div
          className="absolute top-full right-0 z-30 mt-1 min-w-40 rounded-lg border border-white/15 bg-slate-900 p-1 shadow-2xl"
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
