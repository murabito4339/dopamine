import { useMemo } from 'react';
import katex from 'katex';
import type { WorldAnalysis } from '../engine/equations';

export interface EnergyPoint {
  t: number;
  T: number;
  V: number;
  E: number;
}

interface MathPanelProps {
  analysis: WorldAnalysis;
  time: number;
  energyHistory: EnergyPoint[];
  selectedKind: 'particle' | 'body' | null;
  selectedId: string | null;
  onSelectEntry: (kind: 'particle' | 'body', id: string) => void;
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
      className="overflow-x-auto py-0.5 text-xs text-slate-100"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

export function MathPanel({
  analysis,
  time,
  energyHistory,
  selectedKind,
  selectedId,
  onSelectEntry,
}: MathPanelProps) {
  return (
    <div className="space-y-4 text-xs text-slate-300">
      {/* エネルギー数値 & グラフ */}
      <section className="rounded-lg border border-white/10 bg-white/[0.03] p-3">
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="font-semibold text-slate-100">エネルギー保存モニター</h2>
            <span
              className={`rounded px-1.5 py-0.5 text-[10px] ${
                analysis.hasNonConservativeForces
                  ? 'bg-amber-500/15 text-amber-300'
                  : 'bg-emerald-500/15 text-emerald-300'
              }`}
            >
              {analysis.hasNonConservativeForces ? '非保存力あり' : '保存系'}
            </span>
          </div>
          <span className="font-mono text-[11px] text-slate-400">t = {time.toFixed(2)} s</span>
        </div>

        <div className="mb-2 grid grid-cols-3 gap-1.5 font-mono text-[11px]">
          <div className="rounded bg-black/40 p-1.5">
            <div className="text-sky-400">運動 T</div>
            <div className="text-slate-100">{analysis.kineticEnergy.toFixed(2)} J</div>
          </div>
          <div className="rounded bg-black/40 p-1.5">
            <div className="text-amber-400">位置/弾性 V</div>
            <div className="text-slate-100">{analysis.potentialEnergy.toFixed(2)} J</div>
          </div>
          <div className="rounded bg-black/40 p-1.5">
            <div className="text-emerald-400">全 E=T+V</div>
            <div className="text-slate-100">{analysis.totalEnergy.toFixed(2)} J</div>
          </div>
        </div>

        {(analysis.rotationalEnergy > 1e-4 || analysis.elasticEnergy > 1e-4) && (
          <div className="mb-2 flex gap-3 font-mono text-[10px] text-slate-400">
            {analysis.rotationalEnergy > 1e-4 && (
              <span>回転 T_rot: {analysis.rotationalEnergy.toFixed(2)} J</span>
            )}
            {analysis.elasticEnergy > 1e-4 && (
              <span>弾性 U_el: {analysis.elasticEnergy.toFixed(2)} J</span>
            )}
          </div>
        )}

        <EnergyChart history={energyHistory} />
      </section>

      {/* 運動方程式リスト */}
      <section className="rounded-lg border border-white/10 bg-white/[0.03] p-3">
        <h2 className="mb-2 font-semibold text-slate-100">導出された運動方程式</h2>
        {analysis.equations.length === 0 ? (
          <p className="text-slate-500">質点や剛体を配置すると運動方程式がここに表示されます。</p>
        ) : (
          <div className="space-y-2">
            {analysis.equations.map((eq) => {
              const selected = eq.kind === selectedKind && eq.id === selectedId;
              return (
                <button
                  key={`${eq.kind}_${eq.id}`}
                  type="button"
                  onClick={() => onSelectEntry(eq.kind, eq.id)}
                  className={`block w-full rounded-md border p-2 text-left transition ${
                    selected
                      ? 'border-sky-400/60 bg-sky-500/10'
                      : 'border-white/10 bg-black/30 hover:border-white/25'
                  }`}
                >
                  <div className="mb-1 flex items-center gap-1.5 text-[11px] font-mono text-slate-400">
                    <span
                      className="inline-block h-2 w-2 rounded-full"
                      style={{ backgroundColor: eq.color }}
                    />
                    <span>{eq.kind === 'particle' ? `質点 ${eq.label}` : eq.label}</span>
                  </div>
                  <KatexFormula latex={eq.latex} />
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

function EnergyChart({ history }: { history: EnergyPoint[] }) {
  const width = 280;
  const height = 84;

  if (history.length < 2) {
    return (
      <div className="flex h-[84px] items-center justify-center rounded bg-black/30 text-[11px] text-slate-500">
        再生するとグラフが描画されます
      </div>
    );
  }

  let minVal = Infinity;
  let maxVal = -Infinity;
  for (const pt of history) {
    minVal = Math.min(minVal, pt.T, pt.V, pt.E);
    maxVal = Math.max(maxVal, pt.T, pt.V, pt.E);
  }
  const span = Math.max(maxVal - minVal, 1e-3);
  const pad = span * 0.1;
  const yMin = minVal - pad;
  const yMax = maxVal + pad;

  const toPoints = (getter: (pt: EnergyPoint) => number) =>
    history
      .map((pt, i) => {
        const x = (i / (history.length - 1)) * width;
        const y = height - ((getter(pt) - yMin) / (yMax - yMin)) * height;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-[84px] w-full rounded bg-black/40">
      <polyline fill="none" stroke="#38bdf8" strokeWidth="1.5" points={toPoints((p) => p.T)} />
      <polyline fill="none" stroke="#fbbf24" strokeWidth="1.5" points={toPoints((p) => p.V)} />
      <polyline fill="none" stroke="#34d399" strokeWidth="1.8" points={toPoints((p) => p.E)} />
    </svg>
  );
}