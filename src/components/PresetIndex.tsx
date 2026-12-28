import { useEffect, useMemo, useRef, useState } from 'react';
import { PRESET_FIELDS, type PresetMeta } from '../engine/presets';

interface PresetIndexProps {
  presets: readonly PresetMeta[];
  currentPresetId: string | null;
  title: string;
  onSelect: (id: string) => void;
}

interface CategoryGroup {
  title: string;
  items: PresetMeta[];
}

const STORAGE_KEY = 'dopa-open-preset-categories';
const ALL_CATEGORIES = PRESET_FIELDS.flatMap((field) => field.categories);

/** 前に開いていた分類。記録がないか、ブラウザが保存を許さないときは null */
function loadOpenCategories(): string[] | null {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    return Array.isArray(saved) ? ALL_CATEGORIES.filter((c) => saved.includes(c)) : null;
  } catch {
    return null;
  }
}

function saveOpenCategories(categories: string[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(categories));
  } catch {
    // 保存できなくても、開閉はできる
  }
}

/** 「バネ」と「ばね」、全角と半角を区別せずに探せるようにする */
const normalize = (text: string) =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

/** プリセットの目次。ボタンを押すと、分類ごとに開閉できる一覧を画面いっぱいの幅で開く */
export function PresetIndex({ presets, currentPresetId, title, onSelect }: PresetIndexProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [openCategories, setOpenCategories] = useState<string[]>(
    () =>
      loadOpenCategories() ??
      presets.filter((p) => p.id === currentPresetId).map((p) => p.category)
  );
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    rootRef.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest' });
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

  const changeOpenCategories = (categories: string[]) => {
    setOpenCategories(categories);
    saveOpenCategories(categories);
  };

  /** 1 つでも閉じていれば全部開き、全部開いていれば全部閉じる */
  const toggle = (categories: string[]) => {
    const others = openCategories.filter((c) => !categories.includes(c));
    const allOpen = categories.every((c) => openCategories.includes(c));
    changeOpenCategories(allOpen ? others : [...others, ...categories]);
  };

  const select = (preset: PresetMeta) => {
    onSelect(preset.id);
    setOpen(false);
    // 次に一覧を開いたとき、選んだものが見えるようにする
    if (!openCategories.includes(preset.category)) {
      changeOpenCategories([...openCategories, preset.category]);
    }
  };

  const words = useMemo(() => normalize(query).split(/\s+/).filter(Boolean), [query]);
  const isSearching = words.length > 0;

  const groups = useMemo(() => {
    const matches = (p: PresetMeta, field: string) => {
      const text = normalize(`${field} ${p.category} ${p.name} ${p.description}`);
      return words.every((word) => text.includes(word));
    };
    return PRESET_FIELDS.map((field) => ({
      field: field.title,
      categories: field.categories
        .map(
          (category): CategoryGroup => ({
            title: category,
            items: presets.filter((p) => p.category === category && matches(p, field.title)),
          })
        )
        .filter((c) => c.items.length > 0),
    })).filter((g) => g.categories.length > 0);
  }, [presets, words]);

  const allOpen = ALL_CATEGORIES.every((c) => openCategories.includes(c));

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
        <div className="absolute inset-x-0 top-full z-40 max-h-[calc(100dvh-4rem)] overflow-y-auto border-b-2 border-ink bg-paper px-4 pt-3 pb-6 md:px-6">
          <div className="mb-4 flex items-center justify-between gap-4">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="名前や説明で探す（例: 振り子、磁場、歯車）"
              aria-label="プリセットを探す"
              className="field md:max-w-96"
            />
            {!isSearching && (
              <button
                type="button"
                className="text-link shrink-0"
                onClick={() => toggle(ALL_CATEGORIES)}
              >
                {allOpen ? 'すべて閉じる' : 'すべて開く'}
              </button>
            )}
          </div>

          {groups.length === 0 && (
            <p className="text-[13px] text-ink-soft">「{query}」に当てはまるプリセットはありません。</p>
          )}

          {groups.map((group) => {
            const titles = group.categories.map((c) => c.title);
            const fieldOpen = titles.every((c) => openCategories.includes(c));
            return (
              <section
                key={group.field}
                className="border-t border-ink pb-4 md:grid md:grid-cols-[7rem_1fr] md:gap-4"
              >
                <h2 className="flex items-baseline justify-between gap-2 py-2 md:block">
                  <span className="text-[15px] font-bold">{group.field}</span>
                  {!isSearching && titles.length > 1 && (
                    <button
                      type="button"
                      aria-label={`${group.field}の分類をすべて${fieldOpen ? '閉じる' : '開く'}`}
                      className="text-link md:mt-1 md:block"
                      onClick={() => toggle(titles)}
                    >
                      {fieldOpen ? 'まとめて閉じる' : 'まとめて開く'}
                    </button>
                  )}
                </h2>
                <div className="min-w-0 divide-y divide-rule">
                  {group.categories.map((category) => (
                    <Category
                      key={category.title}
                      category={category}
                      isOpen={isSearching || openCategories.includes(category.title)}
                      // 探しているあいだは、見つかったものを隠さない
                      onToggle={isSearching ? null : () => toggle([category.title])}
                      currentPresetId={currentPresetId}
                      onSelect={select}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** 1 つの分類。閉じているときは、中にあるものの名前を 1 行だけ見せる */
function Category({
  category,
  isOpen,
  onToggle,
  currentPresetId,
  onSelect,
}: {
  category: CategoryGroup;
  isOpen: boolean;
  onToggle: (() => void) | null;
  currentPresetId: string | null;
  onSelect: (preset: PresetMeta) => void;
}) {
  const heading = (
    <>
      <span className="shrink-0 text-[13px] font-bold">{category.title}</span>
      <span className="shrink-0 text-[11px] text-ink-soft">{category.items.length}</span>
    </>
  );
  const headingClass = 'flex w-full items-baseline gap-2 px-1.5 py-2 text-left';

  return (
    <div>
      <h3>
        {onToggle ? (
          <button
            type="button"
            aria-expanded={isOpen}
            onClick={onToggle}
            className={`${headingClass} hover:bg-hover`}
          >
            <span aria-hidden className="w-3 shrink-0 text-[13px] text-ink-soft">
              {isOpen ? '−' : '+'}
            </span>
            {heading}
            {!isOpen && (
              <span aria-hidden className="ml-2 min-w-0 truncate text-[11px] text-ink-faint">
                {category.items.map((p) => p.name).join('、')}
              </span>
            )}
          </button>
        ) : (
          <div className={headingClass}>{heading}</div>
        )}
      </h3>
      {isOpen && (
        <ul className="grid gap-x-4 pb-3 sm:grid-cols-2 lg:grid-cols-3 md:pl-5">
          {category.items.map((p) => {
            const isCurrent = p.id === currentPresetId;
            return (
              <li key={p.id}>
                <button
                  type="button"
                  title={p.description}
                  aria-current={isCurrent}
                  onClick={() => onSelect(p)}
                  className={`flex h-full w-full flex-col px-1.5 py-1.5 text-left leading-snug ${
                    isCurrent ? 'bg-ink text-paper' : 'hover:bg-hover'
                  }`}
                >
                  <span className="text-[13px]">{p.name}</span>
                  <span
                    className={`mt-0.5 line-clamp-2 text-[11px] ${isCurrent ? '' : 'text-ink-soft'}`}
                  >
                    {p.description}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
