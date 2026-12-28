import {
  DEFAULT_KT,
  gasBoxCapacity,
  meanKineticEnergy,
  setGasBoxHeight,
  setGasParticleCount,
  setPistonTarget,
} from '../engine/gas';
import type { GasBox, WorldState } from '../engine/types';
import { NumberField, Segmented, SliderField } from './ui';

const WALL_KINDS = [
  { value: 'insulated', label: '熱を通さない' },
  { value: 'thermal', label: '温度を保つ' },
] as const;

/** 気体の箱の設定 */
export function GasBoxEditor({
  world,
  box,
  onMutate,
}: {
  world: WorldState;
  box: GasBox;
  onMutate: () => void;
}) {
  const own = world.particles.filter((p) => p.gasBoxId === box.id);
  const edit = (change: () => void) => {
    change();
    onMutate();
  };

  return (
    <div className="space-y-3">
      <SliderField
        label="粒子の数"
        value={own.length}
        min={0}
        max={Math.max(own.length, gasBoxCapacity(box))}
        step={1}
        unit="個"
        onChange={(v) => edit(() => setGasParticleCount(world, box, v))}
      />
      <div className="space-y-1">
        <span className="text-[11px] text-ink-soft">壁</span>
        <Segmented
          options={WALL_KINDS}
          value={box.wallTemperature === undefined ? 'insulated' : 'thermal'}
          onChange={(kind) =>
            edit(() => {
              // 切り替えた瞬間に温度が跳ばないよう、いまの温度から始める
              if (kind === 'insulated') delete box.wallTemperature;
              else box.wallTemperature = Math.min(3, Math.max(0.05, meanKineticEnergy(own) || DEFAULT_KT));
            })
          }
        />
      </div>
      {box.wallTemperature !== undefined && (
        <SliderField
          label="壁の温度 kT"
          value={box.wallTemperature}
          min={0.05}
          max={3}
          step={0.05}
          unit="J"
          onChange={(v) => edit(() => (box.wallTemperature = v))}
        />
      )}
      <SliderField
        label="ピストンの位置（箱の幅）"
        value={box.targetWidth}
        min={0.4}
        max={Math.max(5, box.targetWidth)}
        step={0.05}
        unit="m"
        onChange={(v) => edit(() => setPistonTarget(world, box, v))}
      />
      <SliderField
        label="ピストンの速さ"
        value={box.pistonSpeed}
        min={0.05}
        max={3}
        step={0.05}
        unit="m/s"
        onChange={(v) => edit(() => (box.pistonSpeed = v))}
      />
      <NumberField
        label="箱の高さ (m)"
        value={box.height}
        step={0.1}
        min={0.4}
        onChange={(v) => edit(() => setGasBoxHeight(world, box, v))}
      />
      <p className="text-[11px] leading-relaxed text-ink-soft">
        右の壁がピストンです。「選択」ツールで左右にドラッグしても動かせます。温度・圧力・速さの分布は「解析」に出ます。
      </p>
    </div>
  );
}
