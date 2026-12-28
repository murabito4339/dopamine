import { EntityIndex, linkTouches, type EntityKind } from './links';
import type { StateHistory } from './stateHistory';
import type { Vec2, WorldState } from './types';

/** 位相空間の 1 点: 座標 q と、その変化の速さ */
export type PhasePoint = [q: number, rate: number];

export interface PhaseAxis {
  id: string;
  /** 切り替えボタンに出す名前 */
  label: string;
  qLabel: string;
  rateLabel: string;
  /** 1 周で元に戻る角度か。−π〜π に折り返し、端をまたぐところで線を切る */
  isAngle: boolean;
  read(history: StateHistory, i: number): PhasePoint;
}

const wrap = (rad: number) => Math.atan2(Math.sin(rad), Math.cos(rad));

/** 支点から見た振れの角度。真下が 0、反時計回りが正 */
function swingAxis(id: string, pivotId: string, pivotLocal: Vec2 | undefined, label: string): PhaseAxis {
  return {
    id: `swing-${pivotId}`,
    label,
    qLabel: '振れ角 θ (rad)',
    rateLabel: '角速度 ω (rad/s)',
    isAngle: true,
    read(history, i) {
      const self = history.read(id, i);
      const pivot = history.read(pivotId, i);
      const { x: lx, y: ly } = pivotLocal ?? { x: 0, y: 0 };
      const cos = Math.cos(pivot.angle);
      const sin = Math.sin(pivot.angle);
      const rx = lx * cos - ly * sin;
      const ry = lx * sin + ly * cos;
      const dx = self.x - (pivot.x + rx);
      const dy = self.y - (pivot.y + ry);
      const dvx = self.vx - (pivot.vx - pivot.omega * ry);
      const dvy = self.vy - (pivot.vy + pivot.omega * rx);
      const distSq = Math.max(dx * dx + dy * dy, 1e-12);
      return [Math.atan2(dx, -dy), (dx * dvy - dy * dvx) / distSq];
    },
  };
}

/** その物体で選べる軸。最初のものが、いちばん見どころのある軸 */
export function listPhaseAxes(world: WorldState, kind: EntityKind, id: string): PhaseAxis[] {
  const x: PhaseAxis = {
    id: 'x',
    label: '横',
    qLabel: 'x (m)',
    rateLabel: 'vx (m/s)',
    isAngle: false,
    read: (h, i) => {
      const s = h.read(id, i);
      return [s.x, s.vx];
    },
  };
  const y: PhaseAxis = {
    id: 'y',
    label: '縦',
    qLabel: 'y (m)',
    rateLabel: 'vy (m/s)',
    isAngle: false,
    read: (h, i) => {
      const s = h.read(id, i);
      return [s.y, s.vy];
    },
  };

  if (kind === 'body') {
    const angle: PhaseAxis = {
      id: 'angle',
      label: '回転',
      qLabel: '角度 θ (rad)',
      rateLabel: '角速度 ω (rad/s)',
      isAngle: true,
      read: (h, i) => {
        const s = h.read(id, i);
        return [wrap(s.angle), s.omega];
      },
    };
    const turns = world.hinges.some((h) => h.bodyAId === id || h.bodyBId === id);
    return turns ? [angle, x, y] : [x, y, angle];
  }

  // 棒・紐の相手を支点とみなす。固定点につながるものを先にする
  const entities = new EntityIndex(world);
  const pivots = [...world.rods, ...world.ropes]
    .filter((l) => linkTouches(l, 'particle', id))
    .map((l) => (l.aId === id && !l.aLocal ? { id: l.bId, local: l.bLocal } : { id: l.aId, local: l.aLocal }))
    .map((end) => ({ ...end, anchor: entities.anchor(end.id, end.local) }))
    .filter((end) => end.anchor !== null)
    .sort((a, b) => Number(isImmobile(b.anchor!.target)) - Number(isImmobile(a.anchor!.target)));
  if (pivots.length > 0) return [swingAxis(id, pivots[0].id, pivots[0].local, '振れ'), x, y];

  // ばねにつながっていれば、ばねの向きに近い方の軸を先にする
  const spring = world.springs.find((s) => linkTouches(s, 'particle', id));
  const a = spring && entities.anchor(spring.aId, spring.aLocal);
  const b = spring && entities.anchor(spring.bId, spring.bLocal);
  const isVertical = a && b ? Math.abs(b.y - a.y) > Math.abs(b.x - a.x) : false;
  return isVertical ? [y, x] : [x, y];
}

const isImmobile = (o: object) =>
  ('isFixed' in o && o.isFixed === true) || ('motionType' in o && o.motionType !== 'dynamic');
