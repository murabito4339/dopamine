import { describeAction, isPending } from '../engine/events';
import { MIN_SEPARATION } from '../engine/networks';
import type { EventAction, WorldEvent, WorldState } from '../engine/types';
import { NumberField, Segmented, SliderField } from './ui';

const TRIGGERS: { value: WorldEvent['trigger']['kind']; label: string }[] = [
  { value: 'button', label: 'ボタンを押したとき' },
  { value: 'time', label: '決まった時刻' },
];

/** 新しいイベントを足す。始めは、図の右下のボタンで起きるようにする */
export function addEvent(world: WorldState, action: EventAction): void {
  world.events.push({
    id: `ev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    trigger: { kind: 'button' },
    action,
  });
}

/** これから起きること・起きたことの一覧 */
export function EventList({ world, onMutate }: { world: WorldState; onMutate: () => void }) {
  // 相手を消したイベントは出さない
  const events = world.events.filter((e) => e.isDone || isPending(world, e));
  if (events.length === 0) {
    return (
      <p className="leading-relaxed text-ink-soft">
        紐やスイッチなどを選んで「あとで…」を押すと、動いている途中で切ったり切り替えたりできます。
      </p>
    );
  }
  return (
    <>
      {events.map((event) => (
        <EventFields
          key={event.id}
          world={world}
          event={event}
          onMutate={onMutate}
          onDelete={() => {
            world.events = world.events.filter((e) => e !== event);
            onMutate();
          }}
        />
      ))}
    </>
  );
}

function EventFields({
  world,
  event,
  onMutate,
  onDelete,
}: {
  world: WorldState;
  event: WorldEvent;
  onMutate: () => void;
  onDelete: () => void;
}) {
  const { trigger, action } = event;
  const edit = (change: () => void) => {
    change();
    onMutate();
  };

  return (
    <div className="subsection space-y-2.5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-bold">
          {event.isDone ? '起きたこと: ' : ''}
          {ACTION_DONE[action.kind] && event.isDone
            ? ACTION_DONE[action.kind]
            : describeAction(world, action)}
        </h3>
        {!event.isDone && (
          <button type="button" className="danger-link shrink-0" onClick={onDelete}>
            取り消す
          </button>
        )}
      </div>
      {!event.isDone && (
        <>
          <Segmented
            options={TRIGGERS}
            value={trigger.kind}
            onChange={(kind) =>
              edit(() => {
                event.isRequested = false;
                event.trigger =
                  kind === 'button' ? { kind } : { kind, time: Math.ceil(world.time) + 1 };
              })
            }
          />
          {trigger.kind === 'time' && (
            <NumberField
              label="時刻 t (s)"
              value={trigger.time}
              step={0.1}
              min={0}
              onChange={(v) => edit(() => (trigger.time = Math.max(0, v)))}
            />
          )}
          {action.kind === 'split' && (
            <SplitFields world={world} action={action} onMutate={onMutate} />
          )}
          {(action.kind === 'heater' || action.kind === 'body-heater') && (
            <NumberField
              label="ヒーターの強さ (W)。負なら冷やす"
              value={action.power}
              step={10}
              onChange={(v) => edit(() => (action.power = v))}
            />
          )}
          {action.kind === 'plates' && (
            <NumberField
              label="極板の間隔 (始めの何倍)"
              value={action.separation}
              step={0.5}
              min={MIN_SEPARATION}
              onChange={(v) => edit(() => (action.separation = Math.max(MIN_SEPARATION, v)))}
            />
          )}
        </>
      )}
    </div>
  );
}

/** 外した接続は一覧に残らず、名前を出せないので、種類だけを書く */
const ACTION_DONE: Partial<Record<EventAction['kind'], string>> = {
  remove: '接続を外した',
  split: '分裂した',
};

function SplitFields({
  world,
  action,
  onMutate,
}: {
  world: WorldState;
  action: Extract<EventAction, { kind: 'split' }>;
  onMutate: () => void;
}) {
  const isParticle = world.particles.some((p) => p.id === action.targetId);
  return (
    <>
      <SliderField
        label={isParticle ? '1 つ目の質量の割合' : '右側の質量の割合'}
        value={action.ratio}
        min={0.05}
        max={0.95}
        step={0.05}
        unit=""
        onChange={(v) => {
          action.ratio = v;
          onMutate();
        }}
      />
      <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
        <NumberField
          label="放出するエネルギー (J)"
          value={action.energy}
          step={0.5}
          min={0}
          onChange={(v) => {
            action.energy = Math.max(0, v);
            onMutate();
          }}
        />
        {isParticle && (
          <NumberField
            label="1 つ目の向き (°)"
            value={(action.angle * 180) / Math.PI}
            step={15}
            onChange={(v) => {
              action.angle = (v * Math.PI) / 180;
              onMutate();
            }}
          />
        )}
      </div>
    </>
  );
}
