import type { ReactNode } from 'react';

/** 設定パネルで共通に使う部品 */

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 border-t border-ink px-4 pt-2.5 pb-5">
      <h2 className="text-[13px] font-bold">{title}</h2>
      {children}
    </section>
  );
}

export function NumberField({
  label,
  value,
  step,
  min,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  step: number;
  min?: number;
  disabled?: boolean;
  onChange: (val: number) => void;
}) {
  return (
    <label className="flex min-w-0 flex-col justify-end gap-1">
      <span className="text-[11px] leading-tight text-ink-soft">{label}</span>
      <input
        type="number"
        step={step}
        min={min}
        disabled={disabled}
        value={Number.isFinite(value) ? Number(value.toFixed(3)) : 0}
        onChange={(e) => {
          const parsed = Number(e.target.value);
          if (Number.isFinite(parsed)) onChange(parsed);
        }}
        className="field text-right"
      />
    </label>
  );
}

export function SliderField({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (val: number) => void;
}) {
  return (
    <label className="block space-y-1">
      <div className="flex justify-between gap-3 text-[11px]">
        <span className="text-ink-soft">{label}</span>
        <span className="whitespace-nowrap">
          {value.toFixed(step >= 1 ? 0 : 2)} {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="block w-full"
      />
    </label>
  );
}

export function CheckField({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3">
      <span>{label}</span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

/** いくつかの中から 1 つを選ぶ、横並びの切り替え */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex border border-ink bg-paper">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          aria-pressed={value === opt.value}
          onClick={() => onChange(opt.value)}
          className={`flex-1 px-2 py-1 text-[11px] whitespace-nowrap ${
            value === opt.value ? 'bg-ink text-paper' : 'hover:bg-hover'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
