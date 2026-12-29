import { chamberLabel, findCylinderOf } from './cylinders';
import { EntityIndex, linkEndLabel } from './links';
import { MIN_SEPARATION, partName } from './networks';
import type {
  BodyHeat,
  EventAction,
  LinkEnds,
  Particle,
  RemovableKind,
  RigidBody,
  Vec2,
  WorldEvent,
  WorldState,
} from './types';

/**
 * イベント: 決まった時刻か、ボタンを押したときに 1 度だけ起きること。
 * 力や接続の一覧が変わるので、フレームの途中ではなく、フレームとフレームの間に起こす
 * （RunRecorder が、イベントの時刻でフレームを区切る）。
 */

const REMOVABLE_LISTS = {
  spring: 'springs',
  rod: 'rods',
  rope: 'ropes',
  pulley: 'pulleys',
  hinge: 'hinges',
  slider: 'sliders',
  wall: 'walls',
} as const satisfies Record<RemovableKind, keyof WorldState>;

const REMOVABLE_NAMES: Record<RemovableKind, string> = {
  spring: 'ばね',
  rod: '棒',
  rope: '紐',
  pulley: '滑車の紐',
  hinge: '回転軸',
  slider: 'スライダー',
  wall: '壁',
};

const findRemovable = (world: WorldState, kind: RemovableKind, id: string) =>
  (world[REMOVABLE_LISTS[kind]] as { id: string }[]).find((item) => item.id === id);

const allConductors = (world: WorldState) => [
  ...world.circuits.flatMap((c) => c.conductors),
  ...world.circuitParts.flatMap((p) => (p.kind === 'conductor' ? [p.conductor] : [])),
];

/** 1 つの輪の回路か、回路の部品のスイッチ */
const findSwitch = (world: WorldState, id: string): { closed: boolean } | undefined =>
  world.circuits.find((c) => c.id === id) ??
  world.circuitParts.find((p) => p.kind === 'switch' && p.id === id) as { closed: boolean } | undefined;

const findCapacitor = (world: WorldState, id: string) => {
  const part = world.circuitParts.find((p) => p.id === id);
  return part?.kind === 'capacitor' ? part : undefined;
};

const findChamber = (world: WorldState, { cylinderId, chamber }: { cylinderId: string; chamber: number }) =>
  world.cylinders.find((c) => c.id === cylinderId)?.chambers[chamber];

/** 固定してある剛体か */
export const isHeld = (world: WorldState, id: string): boolean =>
  world.bodies.find((b) => b.id === id)?.motionType === 'static';

/** 分けられるもの。質点か、動ける長方形の剛体。ふちに巻いたコイルの枠と、ピストンは切れないので除く */
export function findSplittable(world: WorldState, id: string): Particle | RigidBody | null {
  const particle = world.particles.find((p) => p.id === id);
  if (particle) return particle.isFixed ? null : particle;
  const body = world.bodies.find((b) => b.id === id);
  if (body?.motionType !== 'dynamic' || body.shape.kind !== 'rect') return null;
  const hasLoop = allConductors(world).some((c) => c.targetId === id && c.turnsWithBody);
  return hasLoop || findCylinderOf(world, id) ? null : body;
}

/** まだ起きておらず、相手も残っているか */
export function isPending(world: WorldState, event: WorldEvent): boolean {
  if (event.isDone) return false;
  const { action } = event;
  switch (action.kind) {
    case 'remove':
      return findRemovable(world, action.targetKind, action.targetId) !== undefined;
    case 'switch':
      return findSwitch(world, action.circuitId) !== undefined;
    case 'plates':
      return findCapacitor(world, action.partId) !== undefined;
    case 'heater':
      return findChamber(world, action) !== undefined;
    case 'body-heater':
      return world.bodies.some((b) => b.id === action.targetId && b.heat);
    case 'valve':
      return world.gasPipes.some((p) => p.id === action.pipeId);
    case 'release':
      return isHeld(world, action.targetId);
    case 'split':
      return findSplittable(world, action.targetId) !== null;
  }
}

/** 次に時刻で起きるイベントまでの時間 (s)。なければ Infinity */
export function secondsToNextEvent(world: WorldState): number {
  let wait = Infinity;
  for (const event of world.events) {
    if (event.trigger.kind !== 'time' || !isPending(world, event)) continue;
    wait = Math.min(wait, event.trigger.time - world.time);
  }
  return wait;
}

/**
 * 起きる時になったイベントを起こす。1 つ起こすたびに、保存量の変化の内訳に出す名前を返す。
 * tolerance (s) より近い先の分も、いま起こす
 */
export function* fireDueEvents(world: WorldState, tolerance: number): Generator<string> {
  for (const event of [...world.events]) {
    const { trigger } = event;
    const isDue =
      trigger.kind === 'time' ? trigger.time - world.time < tolerance : event.isRequested;
    if (!isDue || !isPending(world, event)) continue;
    perform(world, event.action);
    event.isDone = true;
    event.isRequested = false;
    yield ACTION_LABELS[event.action.kind];
  }
}

const ACTION_LABELS: Record<EventAction['kind'], string> = {
  remove: '接続を外した',
  switch: 'スイッチの切り替え',
  plates: '極板の移動',
  heater: 'ヒーターの切り替え',
  'body-heater': 'ヒーターの切り替え',
  valve: 'コックの切り替え',
  release: '固定を外した',
  split: '分裂',
};

function perform(world: WorldState, action: EventAction): void {
  if (action.kind === 'remove') {
    const key = REMOVABLE_LISTS[action.targetKind];
    const items = world[key] as { id: string }[];
    Object.assign(world, { [key]: items.filter((item) => item.id !== action.targetId) });
  } else if (action.kind === 'switch') {
    const target = findSwitch(world, action.circuitId);
    if (target) target.closed = action.closed;
  } else if (action.kind === 'plates') {
    const capacitor = findCapacitor(world, action.partId);
    if (capacitor) capacitor.targetSeparation = Math.max(MIN_SEPARATION, action.separation);
  } else if (action.kind === 'heater') {
    const chamber = findChamber(world, action);
    if (chamber) chamber.heaterPower = action.power;
  } else if (action.kind === 'body-heater') {
    const heat = world.bodies.find((b) => b.id === action.targetId)?.heat;
    if (heat) heat.heaterPower = action.power;
  } else if (action.kind === 'valve') {
    const pipe = world.gasPipes.find((p) => p.id === action.pipeId);
    if (pipe) pipe.isOpen = action.isOpen;
  } else if (action.kind === 'release') {
    const body = world.bodies.find((b) => b.id === action.targetId);
    if (body) Object.assign(body, { motionType: 'dynamic', vx: 0, vy: 0, omega: 0 });
  } else {
    split(world, action);
  }
}

function split(world: WorldState, action: Extract<EventAction, { kind: 'split' }>): void {
  const target = findSplittable(world, action.targetId);
  if (!target) return;
  const ratio = Math.max(0.05, Math.min(0.95, action.ratio));
  if ('shape' in target) splitRect(world, target, ratio, action.energy);
  else splitParticle(world, target, ratio, action.energy, action.angle);
}

/** 重心のまわりで、分裂のエネルギーを受け取った 2 つが離れる速さ */
const separationSpeed = (energy: number, m1: number, m2: number) =>
  Math.sqrt((2 * Math.max(0, energy) * (m1 + m2)) / (m1 * m2));

/** 質点の見かけの半径 (px) と、大きさ (m) の比。collision.ts と同じ */
const METERS_PER_PX = 1 / 130;

function splitParticle(
  world: WorldState,
  p: Particle,
  ratio: number,
  energy: number,
  angle: number
): void {
  const total = p.mass;
  const [m1, m2] = [total * ratio, total * (1 - ratio)];
  const u = separationSpeed(energy, m1, m2);
  const [ex, ey] = [Math.cos(angle), Math.sin(angle)];
  // 面積が質量に比例する大きさにし、重なってはじき合わないように離して置く
  const radii = [ratio, 1 - ratio].map((share) => Math.max(3, p.radius * Math.sqrt(share)));
  const gap = (radii[0] + radii[1]) * METERS_PER_PX * 1.01;

  const second: Particle = {
    ...p,
    id: `${p.id}_split${world.particles.length}`,
    label: nextLabel(world.particles),
    trail: [],
    mass: m2,
    radius: radii[1],
    x: p.x - gap * ratio * ex,
    y: p.y - gap * ratio * ey,
    vx: p.vx - u * ratio * ex,
    vy: p.vy - u * ratio * ey,
    ...(p.charge && { charge: p.charge * (1 - ratio) }),
    ...(p.wireCurrent && { wireCurrent: p.wireCurrent * (1 - ratio) }),
  };
  p.mass = m1;
  p.radius = radii[0];
  p.x += gap * (1 - ratio) * ex;
  p.y += gap * (1 - ratio) * ey;
  p.vx += u * (1 - ratio) * ex;
  p.vy += u * (1 - ratio) * ey;
  if (p.charge) p.charge *= ratio;
  if (p.wireCurrent) p.wireCurrent *= ratio;
  world.particles = [...world.particles, second];
}

/** 長方形を、質量の割合の所で縦に切る。剛体として動いていた速度をそのまま引き継ぐ */
function splitRect(world: WorldState, b: RigidBody, ratio: number, energy: number): void {
  if (b.shape.kind !== 'rect') return;
  const { width, height } = b.shape;
  const total = b.mass;
  const [m1, m2] = [total * ratio, total * (1 - ratio)];
  const u = separationSpeed(energy, m1, m2);
  const [cos, sin] = [Math.cos(b.angle), Math.sin(b.angle)];
  // 1 つ目が右側（ローカル座標の +x 側）
  const center1 = (width * (1 - ratio)) / 2;
  const center2 = (-width * ratio) / 2;
  const boundary = width / 2 - width * ratio;
  const place = (center: number, speed: number) => ({
    x: b.x + center * cos,
    y: b.y + center * sin,
    vx: b.vx - b.omega * center * sin + speed * cos,
    vy: b.vy + b.omega * center * cos + speed * sin,
  });

  const second: RigidBody = {
    ...b,
    id: `${b.id}_split${world.bodies.length}`,
    label: nextLabel(world.bodies),
    trail: [],
    kinematic: { ...b.kinematic },
    shape: { kind: 'rect', width: width * (1 - ratio), height },
    mass: m2,
    ...place(center2, -u * ratio),
    ...(b.charge && { charge: b.charge * (1 - ratio) }),
    ...(b.heat && { heat: shareOfHeat(b.heat, 1 - ratio) }),
  };
  if (b.heat) b.heat = shareOfHeat(b.heat, ratio);
  Object.assign(b, place(center1, u * (1 - ratio)));
  b.shape = { kind: 'rect', width: width * ratio, height };
  b.mass = m1;
  if (b.charge) b.charge *= ratio;
  world.bodies = [...world.bodies, second];

  moveAttachments(world, b.id, (local) =>
    local.x >= boundary
      ? { id: b.id, local: { x: local.x - center1, y: local.y } }
      : { id: second.id, local: { x: local.x - center2, y: local.y } }
  );
}

/** 温度は同じまま、受け取った熱の合計だけを質量の割合で分ける */
const shareOfHeat = (heat: BodyHeat, ratio: number): BodyHeat => ({
  ...heat,
  contactHeat: heat.contactHeat * ratio,
  heatIn: heat.heatIn * ratio,
  heatOut: heat.heatOut * ratio,
});

/** 剛体に付いている接続を、move が返す剛体と点に付け替える */
function moveAttachments(
  world: WorldState,
  bodyId: string,
  move: (local: Vec2) => { id: string; local: Vec2 }
): void {
  for (const link of [...world.springs, ...world.rods, ...world.ropes, ...world.pulleys]) {
    if (link.aId === bodyId && link.aLocal) {
      ({ id: link.aId, local: link.aLocal } = move(link.aLocal));
    }
    if (link.bId === bodyId && link.bLocal) {
      ({ id: link.bId, local: link.bLocal } = move(link.bLocal));
    }
  }
  for (const pl of world.pulleys) {
    if (pl.pulleyId === bodyId && pl.pulleyLocal) {
      ({ id: pl.pulleyId, local: pl.pulleyLocal } = move(pl.pulleyLocal));
    }
  }
  for (const h of world.hinges) {
    if (h.bodyAId === bodyId) ({ id: h.bodyAId, local: h.localAnchorA } = move(h.localAnchorA));
    if (h.bodyBId === bodyId) ({ id: h.bodyBId, local: h.localAnchorB } = move(h.localAnchorB));
  }
  for (const item of [...world.sliders, ...allConductors(world)]) {
    if (item.targetId === bodyId && item.targetLocal) {
      ({ id: item.targetId, local: item.targetLocal } = move(item.targetLocal));
    }
  }
  for (const th of world.thrusters) {
    if (th.targetKind === 'body' && th.targetId === bodyId) {
      ({ id: th.targetId, local: th.localOffset } = move(th.localOffset));
    }
  }
}

function nextLabel(items: readonly { label: string }[]): string {
  const numbers = items.map((o) => Number(o.label)).filter(Number.isFinite);
  return String(Math.max(0, ...numbers) + 1);
}

/** 「紐 P1–P2 を切る」のような、することの説明 */
export function describeAction(world: WorldState, action: EventAction): string {
  if (action.kind === 'body-heater') {
    const label = world.bodies.find((b) => b.id === action.targetId)?.label ?? '?';
    return `B${label} のヒーターを${action.power === 0 ? '切る' : ` ${action.power} W にする`}`;
  }
  if (action.kind === 'valve') {
    const number = world.gasPipes.findIndex((p) => p.id === action.pipeId) + 1;
    const name = world.gasPipes.length > 1 ? `コック ${number} ` : 'コック';
    return `${name}を${action.isOpen ? '開く' : '閉じる'}`;
  }
  if (action.kind === 'heater') {
    const cylinder = world.cylinders.find((c) => c.id === action.cylinderId);
    const name = cylinder ? chamberLabel(world, cylinder, action.chamber) : '消した気体';
    return action.power === 0 ? `${name} のヒーターを切る` : `${name} のヒーターを ${action.power} W にする`;
  }
  if (action.kind === 'release') {
    const label = world.bodies.find((b) => b.id === action.targetId)?.label ?? '?';
    return `B${label} の固定を外す`;
  }
  if (action.kind === 'plates') {
    const capacitor = findCapacitor(world, action.partId);
    const name = capacitor ? partName(capacitor) : 'コンデンサー';
    return `${name} の極板の間隔を ${Number(action.separation.toFixed(2))} 倍にする`;
  }
  if (action.kind === 'switch') {
    const part = world.circuitParts.find((p) => p.id === action.circuitId);
    if (part) return `${partName(part)} を${action.closed ? '閉じる' : '開く'}`;
    const index = world.circuits.findIndex((c) => c.id === action.circuitId);
    const name = world.circuits.length > 1 ? `回路 ${index + 1} の` : '';
    return `${name}スイッチを${action.closed ? '閉じる' : '開く'}`;
  }
  if (action.kind === 'split') {
    const entities = new EntityIndex(world);
    const particle = entities.particle(action.targetId);
    const label = particle ? `P${particle.label}` : `B${entities.body(action.targetId)?.label ?? '?'}`;
    return `${label} を分裂させる`;
  }
  const name = REMOVABLE_NAMES[action.targetKind];
  const item = findRemovable(world, action.targetKind, action.targetId);
  const link = item as Partial<LinkEnds> | undefined;
  const ends =
    link?.aId !== undefined && link.bId !== undefined
      ? ` ${linkEndLabel(world, link.aId, link.aLocal)}–${linkEndLabel(world, link.bId, link.bLocal)} `
      : '';
  const isString = action.targetKind === 'rope' || action.targetKind === 'pulley';
  return `${name}${ends}を${isString ? '切る' : '外す'}`;
}
