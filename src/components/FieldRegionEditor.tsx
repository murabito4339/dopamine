import { MIN_REGION_SIZE } from '../engine/fields';
import type { FieldRegion, RegionShape } from '../engine/types';
import { CheckField, NumberField, Segmented, SliderField } from './ui';

const SHAPES: { value: RegionShape['kind']; label: string }[] = [
  { value: 'rect', label: '長方形' },
  { value: 'circle', label: '円' },
];

/** 区切った場の設定 */
export function FieldRegionEditor({
  region,
  onMutate,
}: {
  region: FieldRegion;
  onMutate: () => void;
}) {
  const { shape } = region;
  const edit = (change: () => void) => {
    change();
    onMutate();
  };
  const size = (v: number) => Math.max(MIN_REGION_SIZE, v);
  const hasElectric = region.electricX !== 0 || region.electricY !== 0;

  return (
    <div className="space-y-3">
      <p className="leading-relaxed text-ink-soft">
        この範囲の中だけに場がかかります。全体にかかる場には足し合わせます。
      </p>
      <Segmented
        options={SHAPES}
        value={shape.kind}
        onChange={(kind) => {
          if (kind === shape.kind) return;
          edit(() => {
            region.shape =
              shape.kind === 'rect'
                ? { kind: 'circle', radius: Math.min(shape.width, shape.height) / 2 }
                : { kind: 'rect', width: 2 * shape.radius, height: 2 * shape.radius };
          });
        }}
      />
      <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
        <NumberField
          label="中心 X (m)"
          value={region.x}
          step={0.1}
          onChange={(v) => edit(() => (region.x = v))}
        />
        <NumberField
          label="中心 Y (m)"
          value={region.y}
          step={0.1}
          onChange={(v) => edit(() => (region.y = v))}
        />
        {shape.kind === 'rect' ? (
          <>
            <NumberField
              label="幅 (m)"
              value={shape.width}
              step={0.1}
              min={MIN_REGION_SIZE}
              onChange={(v) => edit(() => (shape.width = size(v)))}
            />
            <NumberField
              label="高さ (m)"
              value={shape.height}
              step={0.1}
              min={MIN_REGION_SIZE}
              onChange={(v) => edit(() => (shape.height = size(v)))}
            />
          </>
        ) : (
          <NumberField
            label="半径 (m)"
            value={shape.radius}
            step={0.1}
            min={MIN_REGION_SIZE}
            onChange={(v) => edit(() => (shape.radius = size(v)))}
          />
        )}
      </div>
      <SliderField
        label="磁場 B (正: 手前向き ⊙ ／ 負: 奥向き ⊗)"
        value={region.magnetic}
        min={-8}
        max={8}
        step={0.1}
        unit="T"
        onChange={(v) => edit(() => (region.magnetic = v))}
      />
      <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
        <NumberField
          label="電場 Ex (V/m)"
          value={region.electricX}
          step={0.5}
          onChange={(v) => edit(() => (region.electricX = v))}
        />
        <NumberField
          label="電場 Ey (V/m)"
          value={region.electricY}
          step={0.5}
          onChange={(v) => edit(() => (region.electricY = v))}
        />
      </div>
      {hasElectric && (
        <CheckField
          label="電場の向きを周期的に入れ替える"
          checked={region.electricFrequency !== undefined}
          onChange={(v) =>
            edit(() => {
              if (v) region.electricFrequency = 1;
              else delete region.electricFrequency;
            })
          }
        />
      )}
      {hasElectric && region.electricFrequency !== undefined && (
        <NumberField
          label="周波数 f (Hz)"
          value={region.electricFrequency}
          step={0.1}
          min={0}
          onChange={(v) => edit(() => (region.electricFrequency = Math.max(0, v)))}
        />
      )}
    </div>
  );
}
