import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { PRESET_FIELDS, type PresetMeta } from '../engine/presets';

interface PresetIndexProps {
  presets: readonly PresetMeta[];
  currentPresetId: string | null;
  title: string;
  onSelect: (id: string) => void;
}

const STORAGE_KEY = 'dopa-closed-preset-groups';

/** 前に閉じた見出し。記録がないか、ブラウザが保存を許さないときは、すべて開いておく */
function loadClosedGroups(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter((key) => typeof key === 'string') : [];
  } catch {
    return [];
  }
}

/** プリセットの目次。ボタンを押すと、分野ごとの一覧を画面いっぱいの幅で開く。見出しを押すと開閉する */
export function PresetIndex({ presets, currentPresetId, title, onSelect }: PresetIndexProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [closedGroups, setClosedGroups] = useState(loadClosedGroups);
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

  const groups = useMemo(() => {
    const word = query.trim().toLowerCase();
    const matches = (p: PresetMeta) =>
      !word || `${p.name} ${p.description}`.toLowerCase().includes(word);
    return PRESET_FIELDS.map((field) => ({
      field: field.title,
      categories: field.categories
        .map((title) => ({
          title,
          items: presets.filter((p) => p.category === title && matches(p)),
        }))
        .filter((c) => c.items.length > 0),
    })).filter((g) => g.categories.length > 0);
  }, [presets, query]);

  // 探しているあいだは、見つかったものを隠さない
  const isOpen = (key: string) => query.trim() !== '' || !closedGroups.includes(key);

  const toggle = (key: string) => {
    const next = closedGroups.includes(key)
      ? closedGroups.filter((k) => k !== key)
      : [...closedGroups, key];
    setClosedGroups(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // 保存できなくても、開閉はできる
    }
  };

  return (
    <div ref={rootRef} className="min-w-0 flex-1 md:flex-none">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full min-w-0 items-center gap-3 border border-ink bg-paper px-3 py-1.5 text-left text-[13px] hover:bg-hover md:w-96"
      >
        <span className="min-w-0 flex-1 truncate">{title}</span>
        <span className="shrink-0 text-[11px] text-ink-soft">{open ? '閉じる' : '一覧'}</span>
      </button>

      {open && (
        <div className="absolute inset-x-0 top-full z-40 max-h-[calc(100vh-4rem)] overflow-y-auto border-b-2 border-ink bg-paper px-4 pt-3 pb-6 md:px-6">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="名前や説明で探す（例: 振り子、磁場、歯車）"
            aria-label="プリセットを探す"
            className="field mb-4 md:max-w-96"
          />
          {groups.length === 0 && (
            <p className="text-[13px] text-ink-soft">「{query}」に当てはまるプリセットはありません。</p>
          )}
          {groups.map((group) => (
            <section
              key={group.field}
              className="border-t border-ink py-3 md:grid md:grid-cols-[6rem_1fr] md:gap-4"
            >
              <h2 className={`text-[15px] font-bold ${isOpen(group.field) ? 'mb-2' : ''}`}>
                <Toggle isOpen={isOpen(group.field)} onClick={() => toggle(group.field)}>
                  {group.field}
                </Toggle>
              </h2>
              {isOpen(group.field) && (
                <div className="gap-6 sm:columns-2 lg:columns-3 xl:columns-4">
                  {group.categories.map((category) => {
                    // 分野と同じ名前の分類は見出しを出さず、分野の見出しで開閉する
                    const hasHeading = category.title !== group.field;
                    const key = `${group.field}/${category.title}`;
                    return (
                      <div key={category.title} className="mb-4 break-inside-avoid">
                        {hasHeading && (
                          <h3 className="mb-0.5 text-[11px] text-ink-soft">
                            <Toggle isOpen={isOpen(key)} onClick={() => toggle(key)}>
                              {category.title}
                            </Toggle>
                          </h3>
                        )}
                        {(!hasHeading || isOpen(key)) && (
                          <ul>
                            {category.items.map((p) => (
                              <li key={p.id}>
                                <button
                                  type="button"
                                  title={p.description}
                                  aria-current={p.id === currentPresetId}
                                  onClick={() => {
                                    onSelect(p.id);
                                    setOpen(false);
                                  }}
                                  className={`w-full px-1.5 py-[3px] text-left text-[13px] leading-snug ${
                                    p.id === currentPresetId
                                      ? 'bg-ink text-paper'
                                      : 'hover:bg-hover'
                                  }`}
                                >
                                  {p.name}
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

/** 開閉する見出し。文字の大きさと色は、外側の見出しに合わせる */
function Toggle({
  isOpen,
  onClick,
  children,
}: {
  isOpen: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-expanded={isOpen}
      onClick={onClick}
      className="flex w-full items-baseline justify-between gap-2 text-left hover:bg-hover"
    >
      {children}
      <span aria-hidden className="font-normal text-ink-soft">
        {isOpen ? '−' : '+'}
      </span>
    </button>
  );
}
