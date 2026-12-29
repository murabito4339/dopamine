import { useMemo } from 'react';
import katex from 'katex';
import type { EquationEntry, WorldAnalysis } from '../engine/equations';
import { Section } from './ui';

export interface EnergyPoint {
  t: number;
  T: number;
  V: number;
  E: number;
}

interface MathPanelProps {
  analysis: WorldAnalysis;
  energyHistory: EnergyPoint[];
  selectedKind: EquationEntry['kind'] | null;
  selectedId: string | null;
  onSelectEntry: (kind: EquationEntry['kind'], id: string) => void;
}

const SERIES = [
  { key: 'T', symbol: 'T', label: '運動', color: '#1273b5', width: 1.5 },
  { key: 'V', symbol: 'V', label: '位置・弾性', color: '#a56c00', width: 1.5 },
  { key: 'E', symbol: 'E', label: '合計', color: '#14181b', width: 2 },
] as const;

const isCircuit = ({ kind }: EquationEntry) => kind === 'circuit' || kind === 'circuit-part';
const isWave = ({ kind }: EquationEntry) => kind === 'wave-line' || kind === 'wave-tank';

function titleOf(equations: readonly EquationEntry[]): string {
  if (equations.length > 0 && equations.every(isCircuit)) return '回路の式';
  if (equations.some(isWave)) return equations.every(isWave) ? '波の式' : '波の式と運動方程式';
  return equations.some((eq) => eq.kind === 'cylinder') ? '気体の式と運動方程式' : '運動方程式';
}

function KatexFormula({ latex }: { latex: string }) {
  const html = useMemo(() => {
    return katex.renderToString(latex, {
      throwOnError: false,
      displayMode: false,
    });
  }, [latex]);

  return (
    <div
      className="overflow-x-auto overflow-y-hidden py-1 text-[13px]"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

export function MathPanel({
  analysis,
  energyHistory,
  selectedKind,
  selectedId,
  onSelectEntry,
}: MathPanelProps) {
  const values = {
    T: analysis.kineticEnergy,
    V: analysis.potentialEnergy,
    E: analysis.totalEnergy,
  };
  const details = [
    { label: 'うち回転', value: analysis.rotationalEnergy },
    { label: 'うち弾性', value: analysis.elasticEnergy },
    { label: 'うち気体の内部エネルギー', value: analysis.internalEnergy },
    { label: 'うち物体の熱（300 K が 0）', value: analysis.bodyHeat ?? 0 },
  ].filter((d) => Math.abs(d.value) > 1e-4);

  return (
    <div className="text-xs">
      <Section title="エネルギー">
        <EnergyChart history={energyHistory} />
        <table className="w-full">
          <tbody>
            {SERIES.map((s) => (
              <tr key={s.key} className={s.key === 'E' ? 'border-t border-ink font-bold' : ''}>
                <th scope="row" className="py-1 text-left font-[inherit]">
                  <span className="mr-2 inline-block w-3" style={{ color: s.color }}>
                    {s.symbol}
                  </span>
                  {s.label}
                  {s.key === 'V' && (analysis.internalEnergy > 0 || analysis.bodyHeat !== null) && '・熱'}
                </th>
                <td className="py-1 text-right">{values[s.key].toFixed(2)} J</td>
              </tr>
            ))}
          </tbody>
        </table>
        {details.length > 0 && (
          <p className="flex flex-wrap gap-x-4 text-[11px] text-ink-soft">
            {details.map((d) => (
              <span key={d.label}>
                {d.label} <span className="whitespace-nowrap">{d.value.toFixed(2)} J</span>
              </span>
            ))}
          </p>
        )}
        <p className="text-[11px] leading-relaxed text-ink-soft">
          {analysis.hasNonConservativeForces
            ? analysis.internalEnergy > 0 || analysis.bodyHeat !== null
              ? '熱や仕事の出入りがあるため、合計 E は一定になりません。'
              : '摩擦・抵抗・駆動などがあるため、合計 E は一定になりません。'
            : analysis.bodyHeat !== null
              ? '摩擦や衝突で減った分も、温度を考える物体の熱として合計 E に入ります。'
              : 'エネルギーを減らす力がないため、合計 E は一定に保たれます。'}
        </p>
      </Section>

      <Section title={titleOf(analysis.equations)}>
        {analysis.equations.length === 0 ? (
          <p className="text-ink-soft">質点か剛体を置くと、ここに式が出ます。</p>
        ) : (
          <ul className="-mx-4 border-t border-rule">
            {analysis.equations.map((eq, index) => {
              const selected = eq.kind === selectedKind && eq.id === selectedId;
              return (
                <li key={`${eq.kind}_${eq.id}_${index}`} className="border-b border-rule">
                  <button
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onSelectEntry(eq.kind, eq.id)}
                    className={`block w-full px-4 py-2 text-left ${
                      selected ? 'bg-paper' : 'hover:bg-hover'
                    }`}
                  >
                    <span className="flex items-center gap-2 text-[11px] text-ink-soft">
                      <span
                        className={`inline-block h-2.5 w-2.5 ${eq.kind === 'particle' ? 'rounded-full' : ''}`}
                        style={{ backgroundColor: eq.color }}
                      />
                      {eq.kind === 'particle' ? `質点 ${eq.label}` : eq.label}
                      {selected && <b className="text-ink">選択中</b>}
                    </span>
                    <KatexFormula latex={eq.latex} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Section>
    </div>
  );
}

function EnergyChart({ history }: { history: EnergyPoint[] }) {
  const width = 300;
  const height = 104;
  const plotWidth = width - 16;

  if (history.length < 2) {
    return (
      <div className="flex h-[104px] items-center justify-center bg-paper text-[11px] text-ink-soft">
        再生すると、時間変化のグラフが出ます
      </div>
    );
  }

  let minVal = 0;
  let maxVal = 0;
  for (const pt of history) {
    minVal = Math.min(minVal, pt.T, pt.V, pt.E);
    maxVal = Math.max(maxVal, pt.T, pt.V, pt.E);
  }
  const pad = Math.max(maxVal - minVal, 1e-3) * 0.08;
  const yMin = minVal - pad;
  const yMax = maxVal + pad;
  const toY = (v: number) => height - ((v - yMin) / (yMax - yMin)) * height;

  // 右端に系列名を直接書く。重なるときは上下にずらす
  const last = history[history.length - 1];
  const labels = SERIES.map((s) => ({ ...s, y: toY(last[s.key]) })).sort((a, b) => a.y - b.y);
  labels.forEach((l, i) => {
    l.y = Math.max(l.y, i === 0 ? 9 : labels[i - 1].y + 11);
  });
  const overflow = Math.max(0, labels[labels.length - 1].y - (height - 4));
  for (const l of labels) l.y -= overflow;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="エネルギーの時間変化"
      className="block w-full bg-paper"
    >
      <line x1="0" x2={plotWidth} y1={toY(0)} y2={toY(0)} stroke="#c3cccc" />
      {SERIES.map((s) => (
        <polyline
          key={s.key}
          fill="none"
          stroke={s.color}
          strokeWidth={s.width}
          points={history
            .map(
              (pt, i) =>
                `${((i / (history.length - 1)) * plotWidth).toFixed(1)},${toY(pt[s.key]).toFixed(1)}`
            )
            .join(' ')}
        />
      ))}
      {labels.map((l) => (
        <text key={l.key} x={plotWidth + 4} y={l.y + 1} fontSize="10" fontWeight="700" fill={l.color}>
          {l.symbol}
        </text>
      ))}
    </svg>
  );
}
