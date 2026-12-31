import {
  AMBER,
  body,
  COLORS,
  definePresets,
  DEG,
  GREEN,
  pin,
  PINK,
  pt,
  rampCurve,
  rotatingFrame,
  SKY,
  SLATE,
  springBetween,
  world,
} from '../presetKit';
import type { Particle, Slider, Vec2, WallCurve, WorldState } from '../types';

export default definePresets({
  field: '座標系',
  category: '回転する台の上',
  presets: [
    {
      id: 'turn-string',
      name: '回転台に糸でつないだ玉',
      description: '回転台の上から見ると、糸でつないだ玉は止まり、糸のない緑の玉は縁まで飛ばされます。糸の張力が、外向きの遠心力 mΩ²r とつり合うためです。「解析」タブで比べると、中心から 2 倍遠いピンクの玉は、張力も青の 2 倍です。',
      build: stringOnTable,
    },
    {
      id: 'turn-cut-string',
      name: '回転台の上で糸を切る',
      description: '1 秒後に糸が切れます。台の上から見ると、玉はまず外へ動き出し、しだいに回転と逆の向きへ曲がります。右の「慣性系から見た姿で描く」を入れると、同じ動きが円の接線に沿った直線に見えます。',
      build: cutOnTable,
    },
    {
      id: 'turn-rod-beads',
      name: '回る棒を滑り出す玉',
      description: '棒と一緒に回る系では、なめらかな棒に通した玉は遠心力だけで外へ滑ります。中心から離れるほど遠心力が強く、どんどん速くなります。2 倍遠くから始めたピンクの玉は、いつも青の玉の 2 倍の所にいます。',
      build: rodBeads,
    },
    {
      id: 'turn-rod-springs',
      name: '回る棒の上の、ばねにつないだ玉',
      description: '一緒に回る棒の上で、自然長の同じ 3 本のばねが玉をつなぎとめています。mΩ² = 4 N/m に対し、16 N/m の青は少しだけ、8 N/m の緑は 2 倍に伸びてつり合います。3 N/m のピンクは遠心力の増え方に負け、端まで飛ばされます。',
      build: rodSprings,
    },
    {
      id: 'turn-catch',
      name: '回転台の上のキャッチボール',
      description: '反時計回りの台の上で、左の人から右の人へ投げます。相手に向けたピンクの玉は、コリオリ力で進む向きの右へ曲がって外れます。曲がる分だけ左を狙った黄の玉は、弧を描いて届きます。',
      build: catchOnTable,
    },
    {
      id: 'turn-groove-push',
      name: '回転台の溝が受けるコリオリ力',
      description: '同じ速さで外へ出した 2 つの玉です。溝のない青の玉は進む向きの右へ曲がりますが、溝の中の黄の玉はまっすぐ外へ進みます。溝の壁が横から 2mΩv の力で押し返しているためで、その力は「解析」タブで、玉が速くなるほど増えます。',
      build: groovePush,
    },
    {
      id: 'turn-outside-rest',
      name: '外の静止した物が回って見える',
      description: '回転台から見た、外の地面で止まっている 3 つの玉です。どれも台の回転と逆向きに、同じ周期の円を描きます。内向きのコリオリ力が遠心力の 2 倍なので、差し引き mΩ²r の力が中心を向き、円運動を続けます。',
      build: outsideRest,
    },
    {
      id: 'turn-energy',
      name: '回転系のエネルギー',
      description: '回転台の上の玉は、外へ行くほど速く、中心へ戻るほど遅くなります。運動エネルギーだけでは一定になりませんが、遠心力の位置エネルギー −½mΩ²r² を足すと、「解析」タブのエネルギーのとおり一定です。コリオリ力は仕事をしません。',
      build: tableEnergy,
    },
    {
      id: 'turn-pendulums',
      name: '回転軸からずれた振り子の振れ方',
      description: '回転台の軸から離れた 2 つの振り子を、真上から見ます。静かに放した左の軌跡は、端でとがった星になります。回転を打ち消す速さを付けた右の軌跡は、端が丸く、いつも中央を通る花になります。振れる向きは、どちらも同じ速さで回ります。',
      build: offsetPendulums,
    },
  ],
});

const RIM = 2.2;

/** 台の縁。玉はここで止まる */
const rim = (restitution = 0, friction = 1): WallCurve => ({
  ...rampCurve(
    'rim',
    Array.from({ length: 97 }, (_, i) => polar(RIM, (i / 96) * 2 * Math.PI)),
    restitution,
    SLATE
  ),
  friction,
});

function polar(r: number, angle: number): Vec2 {
  return { x: r * Math.cos(angle), y: r * Math.sin(angle) };
}

/** 中心から外へ向かう溝 */
const radialGroove = (p: Particle, angle: number, inner: number, outer: number): Slider => ({
  id: `sl_${p.id}`,
  targetId: p.id,
  x: 0,
  y: 0,
  angle,
  limitEnabled: true,
  minOffset: inner,
  maxOffset: outer,
  lockRotation: false,
  restAngle: 0,
});

function stringOnTable(): WorldState {
  const center = pin('center', 0, 0);
  return world({
    particles: [center, pt('near', -0.9, 0), pt('far', 1.8, 0, { color: PINK }), pt('loose', 0, 0.9, { color: GREEN })],
    ropes: [
      { id: 'rope1', aId: 'center', bId: 'near', length: 0.9 },
      { id: 'rope2', aId: 'center', bId: 'far', length: 1.8 },
    ],
    curves: [rim()],
    settings: { gravityEnabled: false, airDrag: 1, substeps: 60, frame: rotatingFrame(2) },
  });
}

function cutOnTable(): WorldState {
  return world({
    particles: [pin('center', 0, 0), pt('ball', 0.7, 0, { color: PINK })],
    ropes: [{ id: 'rope', aId: 'center', bId: 'ball', length: 0.7 }],
    curves: [rim()],
    events: [
      {
        id: 'cut',
        trigger: { kind: 'time', time: 1 },
        action: { kind: 'remove', targetKind: 'rope', targetId: 'rope' },
      },
    ],
    settings: { gravityEnabled: false, maxTrailLength: 400, frame: rotatingFrame(0.9) },
  });
}

function rodBeads(): WorldState {
  const near = pt('near', -0.2, 0);
  const far = pt('far', 0.4, 0, { color: PINK });
  return world({
    particles: [near, far],
    sliders: [radialGroove(near, Math.PI, 0, 2), radialGroove(far, 0, 0, 2)],
    settings: { gravityEnabled: false, maxTrailLength: 0, frame: rotatingFrame(0.8) },
  });
}

function rodSprings(): WorldState {
  const rest = 0.6;
  const center = pin('center', 0, 0);
  const beads = [
    { id: 'hard', k: 16, angle: 90 * DEG, color: SKY },
    { id: 'middle', k: 8, angle: 210 * DEG, color: GREEN },
    { id: 'soft', k: 3, angle: 330 * DEG, color: PINK },
  ].map((spec) => ({ ...spec, bead: pt(spec.id, polar(rest, spec.angle).x, polar(rest, spec.angle).y, { color: spec.color }) }));
  return world({
    particles: [center, ...beads.map(({ bead }) => bead)],
    springs: beads.map(({ bead, k }) => springBetween(center, bead, k, 2, rest)),
    sliders: beads.map(({ bead, angle }) => radialGroove(bead, angle, 0.2, 2.1)),
    settings: { gravityEnabled: false, maxTrailLength: 0, frame: rotatingFrame(2) },
  });
}

function catchOnTable(): WorldState {
  const omega = 0.5;
  const time = 2.6;
  const x = 1.7;
  const start = { x: -x + 0.3, y: 0 };
  // 慣性系では等速直線運動。time 秒後の相手の位置へ向ける速度を、台から見た速度に直す
  const goal = polar(x, omega * time);
  const vx = (goal.x - start.x) / time + omega * start.y;
  const vy = (goal.y - start.y) / time - omega * start.x;
  const player = (id: string, px: number) =>
    body(id, { kind: 'circle', radius: 0.2 }, px, 0, { motionType: 'static', restitution: 0, friction: 1, color: SLATE });
  return world({
    particles: [
      pt('straight', start.x, start.y, { vx: Math.hypot(vx, vy), color: PINK, radius: 8 }),
      pt('aimed', start.x, start.y, { vx, vy, color: AMBER, radius: 8 }),
    ],
    bodies: [player('left', -x), player('right', x)],
    curves: [rim()],
    settings: {
      gravityEnabled: false,
      particleRestitution: 0,
      particleFriction: 1,
      maxTrailLength: 400,
      frame: rotatingFrame(omega),
    },
  });
}

function groovePush(): WorldState {
  const omega = 0.8;
  const r = 0.3;
  const speed = 0.4;
  const held = pt('held', r, 0, { vx: speed, color: AMBER });
  return world({
    particles: [held, pt('free', -r, 0, { vx: -speed })],
    sliders: [radialGroove(held, 0, 0, 2)],
    curves: [rim()],
    settings: { gravityEnabled: false, maxTrailLength: 400, frame: rotatingFrame(omega) },
  });
}

function outsideRest(): WorldState {
  const omega = 0.7;
  return world({
    particles: [
      pin('center', 0, 0),
      ...[0.7, 1.3, 1.9].map((r, i) => {
        const { x, y } = polar(r, 90 * DEG + i * 120 * DEG);
        return pt(`rest${i}`, x, y, { vx: omega * y, vy: -omega * x, color: COLORS[i] });
      }),
    ],
    settings: { gravityEnabled: false, maxTrailLength: 500, frame: rotatingFrame(omega) },
  });
}

function tableEnergy(): WorldState {
  return world({
    particles: [pin('center', 0, 0), pt('ball', 0.3, 0, { vx: 0.5, vy: 0.4, color: PINK })],
    curves: [rim(1, 0)],
    settings: { gravityEnabled: false, maxTrailLength: 300, frame: rotatingFrame(0.7) },
  });
}

function offsetPendulums(): WorldState {
  const omega = 0.5;
  const k = 9.8;
  const swing = 1;
  const make = (id: string, side: 1 | -1, isPushed: boolean, color: string) => {
    const center = pin(`pivot${id}`, side * 1.3, 0);
    // 遠心力でわずかに外へずれた、つり合いの位置から測る
    const x = (center.x * k) / (k - omega * omega) + side * swing;
    const bob = pt(`bob${id}`, x, 0, { vy: isPushed ? -omega * side * swing : 0, color });
    return { center, bob };
  };
  const star = make('1', -1, false, SKY);
  const flower = make('2', 1, true, AMBER);
  return world({
    particles: [star.center, star.bob, flower.center, flower.bob],
    springs: [star, flower].map(({ center, bob }) => springBetween(center, bob, k, 0, 0)),
    settings: { gravityEnabled: false, maxTrailLength: 760, frame: rotatingFrame(omega) },
  });
}
