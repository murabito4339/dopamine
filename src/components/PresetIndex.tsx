import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { PRESET_FIELDS, type PresetMeta } from '../engine/presets';

interface PresetIndexProps {
  presets: readonly PresetMeta[];
  currentPresetId: string | null;
  title: string;
  onSelect: (id: string) => void;
}

const CLOSED_FIELDS_KEY = 'dopa-closed-preset-groups';
const OPEN_CATEGORIES_KEY = 'dopa-open-preset-categories';

/** 前に保存した見出し。記録がないか、ブラウザが保存を許さないときは null */
function loadKeys(storageKey: string): string[] | null {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
    return Array.isArray(saved) ? saved.filter((key) => typeof key === 'string') : null;
  } catch {
    return null;
  }
}

function saveKeys(storageKey: string, keys: string[]) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(keys));
  } catch {
    // 保存できなくても、開閉はできる
  }
}

/** 始めに開いておく小見出し。記録がなければ、いまのプリセットがある所だけ */
function initialOpenCategories(presets: readonly PresetMeta[], currentId: string | null): string[] {
  const saved = loadKeys(OPEN_CATEGORIES_KEY);
  if (saved) return saved;
  const category = presets.find((p) => p.id === currentId)?.category;
  const field = PRESET_FIELDS.find((f) => category && f.categories.includes(category));
  return field ? [`${field.title}/${category}`] : [];
}

/**
 * プリセットの目次。ボタンを押すと、分野ごとの一覧を画面いっぱいの幅で開く。
 * 見出しを押すと開閉する。分野は始めから開き、小見出しは閉じておく
 */
export function PresetIndex({ presets, currentPresetId, title, onSelect }: PresetIndexProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [closedFields, setClosedFields] = useState(() => loadKeys(CLOSED_FIELDS_KEY) ?? []);
  const [openCategories, setOpenCategories] = useState(() =>
    initialOpenCategories(presets, currentPresetId)
  );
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
  const searching = query.trim() !== '';
  const isFieldOpen = (key: string) => searching || !closedFields.includes(key);
  const isCategoryOpen = (key: string) => searching || openCategories.includes(key);

  const toggled = (keys: string[], key: string) =>
    keys.includes(key) ? keys.filter((k) => k !== key) : [...keys, key];

  const toggleField = (key: string) => {
    const next = toggled(closedFields, key);
    setClosedFields(next);
    saveKeys(CLOSED_FIELDS_KEY, next);
  };

  const toggleCategory = (key: string) => {
    const next = toggled(openCategories, key);
    setOpenCategories(next);
    saveKeys(OPEN_CATEGORIES_KEY, next);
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
              <h2 className={`text-[15px] font-bold ${isFieldOpen(group.field) ? 'mb-2' : ''}`}>
                <Toggle isOpen={isFieldOpen(group.field)} onClick={() => toggleField(group.field)}>
                  {group.field}
                </Toggle>
              </h2>
              {isFieldOpen(group.field) && (
                <div className="gap-6 sm:columns-2 lg:columns-3 xl:columns-4">
                  {group.categories.map((category) => {
                    // 分野と同じ名前の分類は見出しを出さず、分野の見出しで開閉する
                    const hasHeading = category.title !== group.field;
                    const key = `${group.field}/${category.title}`;
                    return (
                      <div
                        key={category.title}
                        className={`break-inside-avoid ${isCategoryOpen(key) ? 'mb-4' : 'mb-1'}`}
                      >
                        {hasHeading && (
                          <h3 className="mb-0.5 text-[12px] text-ink-soft">
                            <Toggle isOpen={isCategoryOpen(key)} onClick={() => toggleCategory(key)}>
                              <span>
                                {category.title}
                                <span className="ml-1.5">{category.items.length}</span>
                              </span>
                            </Toggle>
                          </h3>
                        )}
                        {(!hasHeading || isCategoryOpen(key)) && (
                          <ul>
                            {category.items.map((p) => (
                              <li key={p.id}>
                                <button
                                  type="button"
                                  title={p.description}
                                  aria-current={p.id === currentPresetId}
                                  onClick={() => {
                                    if (hasHeading && !openCategories.includes(key)) toggleCategory(key);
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
