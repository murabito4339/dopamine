import { MIN_TEMPERATURE } from '../engine/cylinders';
import { isBlockedByCycle } from '../engine/gasPipes';
import { createBodyHeat, endLabel, MATERIALS } from '../engine/heat';
import type { EventAction, GasPipe, HeatLink, RigidBody, WorldState } from '../engine/types';
import { CheckField, NumberField } from './ui';

/** 部屋どうしをつなぐ管と、コックの設定 */
export function PipeEditor({
  world,
  pipe,
  onMutate,
}: {
  world: WorldState;
  pipe: GasPipe;
  onMutate: () => void;
}) {
  const edit = (change: () => void) => {
    change();
    onMutate();
  };
  return (
    <div className="space-y-3">
      <p>
        {endLabel(world, pipe.a)} – {endLabel(world, pipe.b)}
      </p>
      <CheckField
        label="コックを開く"
        checked={pipe.isOpen}
        onChange={(on) => edit(() => (pipe.isOpen = on))}
      />
      <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
        <NumberField
          label="気体の通りやすさ (×10⁻⁶ mol/(s·Pa))"
          value={Number((pipe.conductance * 1e6).toPrecision(6))}
          step={0.5}
          min={0}
          onChange={(v) => edit(() => (pipe.conductance = Math.max(0, v) / 1e6))}
        />
        <NumberField
          label="温度がならされる速さ (1/s)"
          value={pipe.mixingRate}
          step={0.5}
          min={0}
          onChange={(v) => edit(() => (pipe.mixingRate = Math.max(0, v)))}
        />
      </div>
      <p className="text-[11px] leading-relaxed text-ink-soft">
        {isBlockedByCycle(world, pipe)
          ? '決まった順に動かすサイクルの気体とは、行き来しません。'
          : '通りやすさを変えても、落ち着いた後の圧力と温度は同じです。温度がならされる速さを 0 にすると、温度は別々のまま残ります。管の体積は考えません。'}
      </p>
    </div>
  );
}

/** 熱の通り道の設定 */
export function HeatLinkEditor({
  world,
  link,
  onMutate,
}: {
  world: WorldState;
  link: HeatLink;
  onMutate: () => void;
}) {
  return (
    <div className="space-y-3">
      <p>
        {endLabel(world, link.a)} – {endLabel(world, link.b)}
      </p>
      <NumberField
        label="熱の通しやすさ (W/K)"
        value={link.conductance}
        step={5}
        min={0}
        onChange={(v) => {
          link.conductance = Math.max(0, v);
          onMutate();
        }}
      />
      <p className="text-[11px] leading-relaxed text-ink-soft">
        温度の差 1 K あたり、1 秒に伝わる熱です。棒なら「熱伝導率 × 断面積 ÷ 長さ」にあたります。力は伝えません。
      </p>
    </div>
  );
}

/** 剛体の温度と熱の設定 */
export function BodyHeatFields({
  world,
  body,
  onMutate,
  onSchedule,
}: {
  world: WorldState;
  body: RigidBody;
  onMutate: () => void;
  onSchedule: (action: EventAction) => void;
}) {
  const { heat } = body;
  const edit = (change: () => void) => {
    change();
    onMutate();
  };
  const material = heat && MATERIALS.find((m) => m.specificHeat === heat.specificHeat);

  return (
    <div className="subsection space-y-2.5">
      <CheckField
        label="温度と熱を考える"
        checked={heat !== undefined}
        onChange={(on) =>
          edit(() => {
            if (on) {
              body.heat = createBodyHeat();
              return;
            }
            delete body.heat;
            const isOnBody = (end: HeatLink['a']) => 'bodyId' in end && end.bodyId === body.id;
            world.heatLinks = world.heatLinks.filter(({ a, b }) => !isOnBody(a) && !isOnBody(b));
          })
        }
      />
      {heat && (
        <>
          <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
            <NumberField
              label="温度 T (K)"
              value={heat.temperature}
              step={10}
              min={MIN_TEMPERATURE}
              onChange={(v) => edit(() => (heat.temperature = Math.max(MIN_TEMPERATURE, v)))}
            />
            <NumberField
              label="触れた所の熱の通しやすさ (W/K)"
              value={heat.conductance}
              step={20}
              min={0}
              onChange={(v) => edit(() => (heat.conductance = Math.max(0, v)))}
            />
          </div>
          <CheckField
            label="温度の変わらない熱源とみなす"
            checked={heat.isReservoir === true}
            onChange={(on) =>
              edit(() => {
                if (on) heat.isReservoir = true;
                else delete heat.isReservoir;
              })
            }
          />
          {!heat.isReservoir && (
            <>
              <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] text-ink-soft">材料</span>
                  <select
                    className="field"
                    value={material?.name ?? ''}
                    onChange={(e) =>
                      edit(() => {
                        const next = MATERIALS.find((m) => m.name === e.target.value);
                        if (next) heat.specificHeat = next.specificHeat;
                      })
                    }
                  >
                    {!material && <option value="">そのほか</option>}
                    {MATERIALS.map((m) => (
                      <option key={m.name} value={m.name}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </label>
                <NumberField
                  label="比熱 c (J/(kg·K))"
                  value={heat.specificHeat}
                  step={10}
                  min={1}
                  onChange={(v) => edit(() => (heat.specificHeat = Math.max(1, v)))}
                />
              </div>
              <NumberField
                label="中のヒーター (W)。負なら冷やす"
                value={heat.heaterPower}
                step={10}
                onChange={(v) => edit(() => (heat.heaterPower = v))}
              />
              <button
                type="button"
                className="text-link"
                onClick={() =>
                  onSchedule({
                    kind: 'body-heater',
                    targetId: body.id,
                    power: heat.heaterPower === 0 ? 100 : 0,
                  })
                }
              >
                {heat.heaterPower === 0 ? 'あとでヒーターをつける' : 'あとでヒーターを切る'}
              </button>
              <CheckField
                label="まわりの空気へ熱が逃げる"
                checked={heat.surroundings !== undefined}
                onChange={(on) =>
                  edit(() => {
                    if (on) heat.surroundings = { temperature: 300, conductance: 10 };
                    else delete heat.surroundings;
                  })
                }
              />
              {heat.surroundings && (
                <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
                  <NumberField
                    label="まわりの温度 (K)"
                    value={heat.surroundings.temperature}
                    step={10}
                    min={MIN_TEMPERATURE}
                    onChange={(v) =>
                      edit(() => (heat.surroundings!.temperature = Math.max(MIN_TEMPERATURE, v)))
                    }
                  />
                  <NumberField
                    label="熱の逃げやすさ (W/K)"
                    value={heat.surroundings.conductance}
                    step={1}
                    min={0}
                    onChange={(v) => edit(() => (heat.surroundings!.conductance = Math.max(0, v)))}
                  />
                </div>
              )}
            </>
          )}
          <p className="text-[11px] leading-relaxed text-ink-soft">
            摩擦や衝突で減ったエネルギーが熱になり、触れ合った物体を半分ずつ温めます。温度を考えない相手とこすれたときは、すべてこの物体が受け取ります。
          </p>
        </>
      )}
    </div>
  );
}
