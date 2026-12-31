import {
  AMBER,
  body,
  CENTER,
  circleIntersection,
  definePresets,
  DEG,
  distance,
  GREEN,
  hinge,
  localToWorld,
  PALE,
  pin,
  PINK,
  pt,
  pulleyPath,
  rampCurve,
  rodBetween,
  SKY,
  SLATE,
  VIOLET,
  wall,
  world,
} from '../presetKit';
import type { HingeJoint, Particle, Pulley, RigidBody, Rod, Slider, Thruster, Vec2, WallLine, WorldState } from '../types';

export default definePresets({
  field: '力学',
  category: '機械・からくり',
  presets: [
    {
      id: 'mech-levers',
      name: 'てこの 3 つの種類',
      description: '支点は、左のてこでは力と荷物のあいだに、あとの 2 つでは左端にあります。左と真ん中は、1.2 kg の青いおもりが 3 倍の距離を動いて、3 kg のピンクの荷物を持ち上げます。支点の近くを引く右は、1 kg の荷物に 3.6 kg が要る代わりに、荷物が 3 倍の距離を動きます。',
      camera: { x: 0.15, y: 0.25, pixelsPerMeter: 125, minWidth: 5 },
      build: levers,
    },
    {
      id: 'mech-bicycle-gears',
      name: '変速付きの自転車',
      description: 'ペダルの歯車だけが違う 2 台が、同じ速さでこぎます。大きい歯車の下のピンクは、平地では 2 倍の速さで進みますが、同じ力では坂を上れません。小さい歯車の上の青は、遅い代わりに車輪を押す力が 2 倍になり、坂を上りきります。',
      camera: { x: 0, y: 0.1, pixelsPerMeter: 118, minWidth: 5.4 },
      build: bicycleGears,
    },
    {
      id: 'mech-planetary',
      name: '遊星歯車',
      description: '真ん中の黄の歯車をモーターで回すと、青い歯車が、動かない外の輪の内側をかみ合って転がり、逆向きに自転しながら公転します。3 つをつなぐピンクの腕は、黄の歯車と同じ向きに、1/4 の速さで回ります。',
      build: planetary,
    },
    {
      id: 'mech-cam',
      name: 'カムと上下する棒',
      description: '中心からずれた軸で回る円盤 (カム) が、ばねで押さえた棒を押し上げたり下ろしたりします。軸のずれが 2 倍のピンクは、上下する幅も青の 2 倍です。',
      build: cams,
    },
    {
      id: 'mech-pantograph',
      name: 'パンタグラフの拡大図',
      description: '平行四辺形に組んだ棒で、左下の支点・黄の点・ピンクの点が、いつも一直線に並びます。支点からの距離が 2 倍なので、黄の点が描いた図形を、ピンクの点が 2 倍の大きさで描きます。',
      build: pantograph,
    },
    {
      id: 'mech-scissor-jack',
      name: 'はさみ形のジャッキ',
      description: '右下の灰色の台がばねごしに足を押すと、横に縮んだ分だけ、上の 1 kg のおもりが高く上がります。畳まれているときほど大きな力が要るので、ばねは低いときに大きく縮み、高く伸びるほど縮みが小さくなります。',
      build: scissorJack,
    },
    {
      id: 'mech-watt',
      name: 'ワットの直線機構',
      description: '左右の腕の先は円弧を描きますが、2 本をつなぐ短い棒の中点 (ピンクの線) は、ほぼまっすぐ上下に動きます。左右の腕の先が反対の向きへずれて、打ち消し合うためです。',
      build: watt,
    },
    {
      id: 'mech-toggle',
      name: 'ひざの仕組みで生む大きな力',
      description: '3 台とも、10 N の力で赤い台を押します。赤い台の支えは 30 N で折れます。右の棒で直接押しても、真ん中の曲がったひざで押しても折れませんが、左のようにひざがまっすぐに近いと、下へ押す力が何倍にもなって支えが折れます。',
      build: toggle,
    },
    {
      id: 'mech-wiper',
      name: '平行に動くワイパー',
      description: '左は平行四辺形に組んだ棒で、ピンクの刃が向きを変えずに左右へ動きます。1 本の腕に付けた右の刃は、同じ角度だけ振れると、刃も一緒に傾きます。',
      build: wipers,
    },
    {
      id: 'mech-trebuchet',
      name: '投石機 (おもりと投げ紐)',
      description: '10 kg のおもりが落ちて長い腕を振り、投げ紐の先の 1 kg の玉を投げます。腕と紐が続けて伸びきることで、おもりの失った位置エネルギーの多くが玉に集まります。紐は、玉が斜め上へ向いた瞬間に外れます。',
      camera: { x: 0, y: 1.5, pixelsPerMeter: 118, minWidth: 6 },
      build: trebuchet,
    },
    {
      id: 'mech-ferris-wheel',
      name: '観覧車',
      description: '勢いを付けた輪が回り続けても、ふちに吊るしたゴンドラは、自分の重さでいつも下を向きます。吊るす点が、重心より上にあるためです。',
      camera: { x: 0, y: 0.1, pixelsPerMeter: 120 },
      build: ferrisWheel,
    },
    {
      id: 'mech-overbalanced-wheel',
      name: '永久に回りそうな車輪',
      description: '右側では腕が外へ開いて重さが遠くなり、回り続けそうに見えます。しかし遠い右側は腕の数が少なく、1 回転の仕事の合計は 0 です。始めの勢いは、腕が止め具に当たるたびに失われ、回れなくなって揺れるだけになります。',
      build: overbalancedWheel,
    },
    {
      id: 'mech-marble-run',
      name: 'ビー玉の転がるコース',
      description: 'ピンクの玉が坂とループを通ってドミノを倒し、最後のドミノがシーソーの片側を押し下げ、反対側の青い箱が跳ね上がります。始めの位置エネルギーが、次々に形を変えて受け渡されます。',
      camera: { x: 0, y: 0.1, pixelsPerMeter: 118, minWidth: 5.4 },
      build: marbleRun,
    },
  ],
});

const rect = (width: number, height: number) => ({ kind: 'rect' as const, width, height });
const circle = (radius: number) => ({ kind: 'circle' as const, radius });

/** a から b までの細長い棒。重心は 2 点のまん中 */
function bar(id: string, a: Vec2, b: Vec2, width: number, opt: Partial<RigidBody> = {}): RigidBody {
  return body(id, rect(distance(a, b), width), (a.x + b.x) / 2, (a.y + b.y) / 2, {
    angle: Math.atan2(b.y - a.y, b.x - a.x),
    ...opt,
  });
}

/** 剛体を留める溝。向きは変えさせない */
const guide = (b: RigidBody, angle: number, min: number, max: number): Slider => ({
  id: `sl_${b.id}`,
  targetId: b.id,
  targetLocal: CENTER,
  x: b.x,
  y: b.y,
  angle,
  limitEnabled: true,
  minOffset: min,
  maxOffset: max,
  lockRotation: true,
  restAngle: b.angle,
});

const push = (id: string, target: Particle | RigidBody, force: number, angle: number): Thruster => ({
  id,
  targetKind: 'shape' in target ? 'body' : 'particle',
  targetId: target.id,
  localOffset: CENTER,
  localAngle: angle - ('shape' in target ? target.angle : 0),
  mode: 'constant',
  force,
  oscAmplitude: 0,
  oscFreq: 1,
  manualActive: false,
});

function levers(): WorldState {
  const y = 0.3;
  const tilt = 12 * DEG;
  /** 支点から s の所。始めは荷物の側が下がっている */
  const make = (id: string, x: number, ends: { load: number; pull: number; mass: number }) => {
    const at = (s: number) => ({ x: x + s * Math.cos(tilt), y: y - s * Math.sin(tilt) });
    const pivot = pin(`${id}_pivot`, x, y);
    const end = (name: string, s: number) => pt(`${id}_${name}`, at(s).x, at(s).y, { mass: 0.05, radius: 4, color: AMBER });
    const loadEnd = end('at', ends.load);
    const pullEnd = end('by', ends.pull);
    // 3 点が一直線だと曲がってしまうので、支点の下の点と結んで三角形にする
    const brace = pt(`${id}_brace`, x + (ends.load + ends.pull) / 4, y - 0.2, { mass: 0.02, radius: 3, color: PALE });
    const load = pt(`${id}_load`, loadEnd.x, loadEnd.y - 0.45, { mass: ends.mass, color: PINK, radius: 9 + 2 * ends.mass });
    return {
      loadEnd,
      pullEnd,
      load,
      particles: [pivot, loadEnd, pullEnd, brace, load],
      rods: [
        rodBetween(pivot, loadEnd),
        rodBetween(pivot, pullEnd),
        rodBetween(pivot, brace),
        rodBetween(brace, loadEnd),
        rodBetween(brace, pullEnd),
      ],
      rope: { id: `rp_${id}`, aId: loadEnd.id, bId: load.id, length: 0.45 },
      shelf: wall(`shelf_${id}`, load.x - 0.18, load.y - load.radius / 130, load.x + 0.18, load.y - load.radius / 130, 0, 1),
    };
  };
  const first = make('first', -1.35, { load: 0.3, pull: -0.9, mass: 3 });
  const second = make('second', -0.55, { load: 0.4, pull: 1.2, mass: 3 });
  const third = make('third', 1.35, { load: 1.2, pull: 0.4, mass: 1 });
  const pull = pt('first_pull', first.pullEnd.x, first.pullEnd.y - 0.45, { mass: 1.2, radius: 11 });
  /** 力を加える点を、滑車ごしに真上へ引く */
  const lift = (id: string, at: Particle, side: 1 | -1, radius: number, mass: number) => {
    const axle = pin(`${id}_axle`, at.x + side * radius, 1.75);
    const weight = pt(`${id}_pull`, at.x + 2 * side * radius, 1.2, { mass, radius: 9 + 1.6 * mass });
    const pulley: Pulley = {
      id: `pl_${id}`,
      pulleyId: axle.id,
      aId: at.id,
      bId: weight.id,
      length: pulleyPath(at, weight, axle, radius)!.length,
      radius,
    };
    return { axle, weight, pulley };
  };
  const lift2 = lift('second', second.pullEnd, 1, 0.13, 1.2);
  const lift3 = lift('third', third.pullEnd, -1, 0.3, 3.6);
  // 力を加えるおもりは、棒の振れる幅の分だけ下がった所で止める
  const stop = (id: string, weight: Particle, drop: number) => {
    const at = weight.y - drop - weight.radius / 130;
    return wall(`stop_${id}`, weight.x - 0.16, at, weight.x + 0.16, at, 0, 1);
  };
  return world({
    particles: [
      ...first.particles,
      pull,
      ...second.particles,
      lift2.axle,
      lift2.weight,
      ...third.particles,
      lift3.axle,
      lift3.weight,
    ],
    rods: [...first.rods, ...second.rods, ...third.rods],
    ropes: [
      first.rope,
      second.rope,
      third.rope,
      { id: 'rp_pull', aId: first.pullEnd.id, bId: pull.id, length: 0.45 },
    ],
    pulleys: [lift2.pulley, lift3.pulley],
    walls: [
      first.shelf,
      second.shelf,
      third.shelf,
      stop('first', pull, 2 * 0.9 * Math.sin(tilt)),
      stop('second', lift2.weight, 2 * 1.2 * Math.sin(tilt)),
      stop('third', lift3.weight, 2 * 0.4 * Math.sin(tilt)),
    ],
    settings: { airDrag: 0.5, maxTrailLength: 0 },
  });
}

function bicycleGears(): WorldState {
  const wheelR = 0.18;
  const make = (id: string, ground: number, sprocket: number, color: string) => {
    const x = -2;
    const y = ground + wheelR;
    const wheel = (name: string, at: number) =>
      body(`${id}_${name}`, circle(wheelR), at, y, { mass: 0.3, friction: 1, restitution: 0, color: PALE });
    const back = wheel('back', x - 0.36);
    const front = wheel('front', x + 0.36);
    const frame = body(`${id}_frame`, rect(0.72, 0.08), x, y + 0.3, { mass: 1.4, color });
    const pedal = body(`${id}_pedal`, circle(sprocket), x, y + 0.08, { mass: 0.2, color: AMBER });
    const join = (b: RigidBody, opt: Partial<HingeJoint> = {}) =>
      hinge(`h_${b.id}`, frame.id, { x: b.x - frame.x, y: b.y - frame.y }, CENTER, { bodyBId: b.id, noCollide: true, ...opt });
    return {
      bodies: [back, front, frame, pedal],
      hinges: [join(back), join(front), 
join(pedal, { motorEnabled: true, motorSpeed: -5, maxMotorTorque: 0.6 })],
      gears: [{ id: `belt_${id}`, kind: 'belt' as const, bodyAId: pedal.id, bodyBId: back.id }],
    };
  };
  const track = (id: string, ground: number) => {
    const tilt = 15 * DEG;
    const foot = -0.2;
    const points: Vec2[] = [{ x: -2.65, y: ground + 0.5 }, { x: -2.6, y: ground }];
    // 平地から坂へ、なめらかにつなぐ
    for (let i = 0; i <= 20; i++) {
      const a = (tilt * i) / 20;
      points.push({ x: foot + 1.2 * Math.sin(a), y: ground + 1.2 * (1 - Math.cos(a)) });
    }
    const last = points[points.length - 1];
    const run = 2.2 - last.x;
    const top = { x: 2.2, y: last.y + run * Math.tan(tilt) };
    points.push(top, { x: 2.65, y: top.y }, { x: 2.65, y: top.y + 0.5 });
    return { ...rampCurve(`track_${id}`, points, 0, SLATE), friction: 1 };
  };
  const slow = make('slow', 0.8, 0.07, SKY);
  const fast = make('fast', -1.6, 0.14, PINK);
  return world({
    bodies: [...slow.bodies, ...fast.bodies],
    hinges: [...slow.hinges, ...fast.hinges],
    gears: [...slow.gears, ...fast.gears],
    curves: [track('slow', 0.8), track('fast', -1.6)],
    settings: { substeps: 30, maxTrailLength: 0 },
  });
}

function planetary(): WorldState {
  const y = 0.2;
  const [sunR, planetR] = [0.45, 0.45];
  const ringR = sunR + 2 * planetR;
  const orbit = sunR + planetR;
  const ring = body('ring', circle(ringR), 0, y, { motionType: 'static', color: PALE });
  const sun = body('sun', circle(sunR), 0, y, { mass: 1, color: AMBER });
  const arm = body('arm', { kind: 'equilateral-triangle', size: orbit * 0.9 }, 0, y, { mass: 0.3, color: PINK });
  const planets = [90, 210, 330].map((a, i) =>
    body(`planet${i}`, circle(planetR), orbit * Math.cos(a * DEG), y + orbit * Math.sin(a * DEG), { mass: 0.5 })
  );
  const link = (id: string, a: string, b: string, localA: Vec2, opt: Partial<HingeJoint> = {}) =>
    hinge(id, a, localA, CENTER, { bodyBId: b, noCollide: true, ...opt });
  return world({
    bodies: [ring, sun, ...planets, arm],
    hinges: [
      link('h_sun', 'ring', 'sun', CENTER, { motorEnabled: true, motorSpeed: 3 }),
      link('h_arm', 'ring', 'arm', CENTER),
      link('h_both', 'sun', 'arm', CENTER),
      ...planets.map((p) => link(`h_${p.id}`, 'arm', p.id, { x: p.x, y: p.y - y })),
    ],
    gears: planets.flatMap((p) => [
      { id: `mesh_${p.id}`, kind: 'mesh' as const, bodyAId: 'sun', bodyBId: p.id },
      // 輪の内側とのかみ合い。ベルトと同じく、2 つの回る向きがそろう
      { id: `inner_${p.id}`, kind: 'belt' as const, bodyAId: 'ring', bodyBId: p.id },
    ]),
    settings: { gravityEnabled: false, maxTrailLength: 0 },
  });
}

function cams(): WorldState {
  const radius = 0.4;
  const y = -0.7;
  const make = (id: string, x: number, offset: number, color: string) => {
    const disc = body(`${id}_cam`, circle(radius), x + offset, y, { mass: 1, friction: 0, restitution: 0, color: AMBER });
    const rod = body(`${id}_rod`, rect(0.2, 1.2), x, y + radius + 0.6, { mass: 0.5, friction: 0, restitution: 0, color });
    return {
      bodies: [disc, rod],
      hinge: hinge(`h_${id}`, disc.id, { x: -offset, y: 0 }, { x, y }, { motorEnabled: true, motorSpeed: 3 }),
      slider: guide(rod, 90 * DEG, -0.5, 0.6),
      hook: pin(`${id}_hook`, x, 1.9),
      spring: { id: `s_${id}`, aId: `${id}_hook`, bId: rod.id, bLocal: { x: 0, y: 0.6 }, k: 12, damping: 0, restLength: 1.6 },
    };
  };
  const small = make('small', -0.9, 0.12, SKY);
  const large = make('large', 0.9, 0.24, PINK);
  return world({
    bodies: [...small.bodies, ...large.bodies],
    hinges: [small.hinge, large.hinge],
    sliders: [small.slider, large.slider],
    particles: [small.hook, large.hook],
    springs: [small.spring, large.spring],
    settings: { gravityEnabled: false, substeps: 60, maxTrailLength: 0 },
  });
}

function pantograph(): WorldState {
  const a = 1.05;
  const base = { x: -1.6, y: -1.1 };
  const crankAt = { x: base.x + 1.05, y: base.y + 0.8 };
  // モーターで回る腕の先で、さらに円盤を逆向きに回して、三つ葉の図形を描く
  const [r1, r2] = [0.3, 0.13];
  const joint = { x: crankAt.x + r1, y: crankAt.y };
  const tracer = body('tracer', circle(0.07), joint.x + r2, joint.y, { mass: 0.3, color: AMBER });
  const crank = body('crank', circle(r1), crankAt.x, crankAt.y, {
    motionType: 'kinematic',
    kinematic: { vx: 0, vy: 0, omega: 1, ampX: 0, ampY: 0, freq: 1 },
    color: SLATE,
  });
  const m = circleIntersection(base, a, tracer, a, 1);
  const top = { x: 2 * m.x - base.x, y: 2 * m.y - base.y };
  const end = { x: 2 * tracer.x - base.x, y: 2 * tracer.y - base.y };
  const left = bar('left', base, top, 0.05, { mass: 0.3, color: PALE });
  const right = bar('right', top, end, 0.05, { mass: 0.3, color: PALE });
  const pen = body('pen', circle(0.07), end.x, end.y, { mass: 0.05, color: PINK });
  const hold = { bodyBId: '', noCollide: true };
  return world({
    bodies: [crank, left, right, tracer, pen],
    hinges: [
      hinge('h_tracer', 'crank', { x: r1, y: 0 }, { x: -r2, y: 0 }, {
        ...hold,
        bodyBId: 'tracer',
        motorEnabled: true,
        motorSpeed: -3,
      }),
      hinge('h_base', 'left', { x: -a, y: 0 }, base),
      hinge('h_top', 'left', { x: a, y: 0 }, { x: -a, y: 0 }, { ...hold, bodyBId: 'right' }),
      hinge('h_pen', 'right', { x: a, y: 0 }, CENTER, { ...hold, bodyBId: 'pen' }),
    ],
    rods: [
      { id: 'r_left', aId: 'left', aLocal: CENTER, bId: 'tracer', bLocal: CENTER, length: a },
      { id: 'r_right', aId: 'right', aLocal: CENTER, bId: 'tracer', bLocal: CENTER, length: a },
    ],
    settings: { gravityEnabled: false, substeps: 60, maxTrailLength: 420 },
  });
}

function scissorJack(): WorldState {
  const length = 1.1;
  const angle = 47.5 * DEG;
  const stages = 2;
  const foot = { x: -0.7, y: -1.4 };
  const [dx, dy] = [length * Math.cos(angle), length * Math.sin(angle)];
  const joints = Array.from({ length: stages + 1 }, (_, i) => ({
    left: { x: foot.x, y: foot.y + i * dy },
    right: { x: foot.x + dx, y: foot.y + i * dy },
  }));
  const bars = Array.from({ length: stages }, (_, i) => ({
    rising: bar(`rise${i}`, joints[i].left, joints[i + 1].right, 0.06, { mass: 0.1, color: SKY }),
    falling: bar(`fall${i}`, joints[i + 1].left, joints[i].right, 0.06, { mass: 0.1, color: GREEN }),
  }));
  const h = length / 2;
  const last = bars[stages - 1];
  const load = pt('load', foot.x + dx / 2, joints[stages].left.y + dy / 2, { mass: 1, color: PINK, radius: 16 });
  const reach = 0.7;
  const face = foot.x + 0.684 + reach;
  const pusher = body('pusher', rect(0.24, 0.3), face + 0.12, foot.y, {
    motionType: 'kinematic',
    color: SLATE,
    kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0.165, ampY: 0, freq: 0.1 },
  });
  const pair = { noCollide: true };
  return world({
    bodies: [...bars.flatMap(({ rising, falling }) => [rising, falling]), pusher],
    particles: [load],
    hinges: [
      hinge('h_foot', 'rise0', { x: -h, y: 0 }, foot),
      ...bars.map((_, i) => hinge(`h_mid${i}`, `rise${i}`, CENTER, CENTER, { ...pair, bodyBId: `fall${i}` })),
      ...bars.slice(1).flatMap((_, i) => [
        hinge(`h_l${i}`, `fall${i}`, { x: -h, y: 0 }, { x: -h, y: 0 }, { ...pair, bodyBId: `rise${i + 1}` }),
        hinge(`h_r${i}`, `rise${i}`, { x: h, y: 0 }, { x: h, y: 0 }, { ...pair, bodyBId: `fall${i + 1}` }),
      ]),
    ],
    sliders: [
      {
        id: 'sl_foot',
        targetId: 'fall0',
        targetLocal: { x: h, y: 0 },
        x: foot.x,
        y: foot.y,
        angle: 0,
        limitEnabled: true,
        minOffset: 0.3,
        maxOffset: 1.05,
        lockRotation: false,
        restAngle: 0,
      },
    ],
    rods: [
      { id: 'r_l', aId: last.falling.id, aLocal: { x: -h, y: 0 }, bId: 'load', length: h },
      { id: 'r_r', aId: last.rising.id, aLocal: { x: h, y: 0 }, bId: 'load', length: h },
    ],
    springs: [
      {
        id: 's_push',
        aId: 'fall0',
        aLocal: { x: h, y: 0 },
        bId: 'pusher',
        bLocal: { x: -0.12, y: 0 },
        k: 450,
        damping: 12,
        restLength: reach,
      },
    ],
    settings: { substeps: 40, maxTrailLength: 0 },
  });
}

function watt(): WorldState {
  const arm = 1.25;
  const half = 0.35;
  const y = 0.2;
  const speed = 1.5;
  const link = { width: 0.07, opt: { mass: 0.3, vy: speed } };
  const spring = { springEnabled: true, springK: 3.2 };
  const pivotL = { x: -arm, y: y + half };
  const pivotR = { x: arm, y: y - half };
  const left = bar('left', pivotL, { x: 0, y: y + half }, 0.07, { mass: 0.3, vy: speed / 2, omega: speed / arm });
  const right = bar('right', { x: 0, y: y - half }, pivotR, 0.07, { mass: 0.3, vy: speed / 2, omega: -speed / arm, color: AMBER });
  const middle = bar('middle', { x: 0, y: y - half }, { x: 0, y: y + half }, link.width, { ...link.opt, color: PINK });
  return world({
    bodies: [left, right, middle],
    hinges: [
      hinge('h_left', 'left', { x: -arm / 2, y: 0 }, pivotL, spring),
      hinge('h_right', 'right', { x: arm / 2, y: 0 }, pivotR, spring),
      hinge('h_top', 'left', { x: arm / 2, y: 0 }, { x: half, y: 0 }, { bodyBId: 'middle', noCollide: true }),
      hinge('h_bottom', 'right', { x: -arm / 2, y: 0 }, { x: -half, y: 0 }, { bodyBId: 'middle', noCollide: true }),
    ],
    settings: { gravityEnabled: false, substeps: 40, maxTrailLength: 260 },
  });
}

function toggle(): WorldState {
  const force = 10;
  const top = 1.8;
  const link = 0.85;
  const headH = 0.16;
  const start = 38 * DEG;
  const table = (id: string, x: number, topY: number) => {
    const plate = body(`${id}_plate`, rect(0.6, 0.12), x, topY - 0.06, { mass: 0.3, restitution: 0, color: PINK });
    const foot = pin(`${id}_foot`, x, topY - 0.7);
    return {
      plate,
      foot,
      slider: guide(plate, 90 * DEG, -0.45, 0),
      support: { id: `r_${id}`, aId: plate.id, aLocal: { x: 0, y: -0.06 }, bId: foot.id, length: 0.58, breakForce: 30 },
    };
  };
  const knee = (id: string, x: number, contact: number) => {
    const y = top - 2 * link * Math.cos(start);
    const hook = pin(`${id}_hook`, x, top);
    const joint = pt(`${id}_knee`, x - link * Math.sin(start), top - link * Math.cos(start), { mass: 0.1, color: AMBER });
    const head = body(`${id}_head`, rect(0.4, headH), x, y - headH / 2, { mass: 0.1, restitution: 0, color: SKY });
    const base = table(id, x, top - 2 * link * Math.cos(contact) - headH);
    return {
      base,
      particles: [hook, joint, base.foot],
      bodies: [head, base.plate],
      rods: [rodBetween(hook, joint), { id: `r2_${id}`, aId: joint.id, bId: head.id, bLocal: { x: 0, y: headH / 2 }, length: link }] as Rod[],
      sliders: [guide(head, 90 * DEG, -0.6, 0.1), base.slider],
      thruster: push(`th_${id}`, joint, force, 0),
      // ひざが伸びきった所で止める
      stop: wall(`stop_${id}`, x + 10 / 130, 1.3, x + 10 / 130, 0.6, 0, 0, PALE) as WallLine,
    };
  };
  const straight = knee('straight', -1.6, 5 * DEG);
  const bent = knee('bent', 0.3, 25 * DEG);
  const direct = body('direct', rect(0.16, 1.2), 1.9, 0.9, { mass: 0.2, restitution: 0, color: SKY });
  const directBase = table('direct', 1.9, 0.1);
  return world({
    particles: [...straight.particles, ...bent.particles, directBase.foot],
    bodies: [...straight.bodies, ...bent.bodies, direct, directBase.plate],
    rods: [...straight.rods, ...bent.rods, straight.base.support, bent.base.support, directBase.support],
    sliders: [...straight.sliders, ...bent.sliders, guide(direct, 90 * DEG, -0.8, 0.1), directBase.slider],
    thrusters: [straight.thruster, bent.thruster, push('th_direct', direct, force, -90 * DEG)],
    walls: [straight.stop, bent.stop],
    settings: { airDrag: 14, substeps: 30, maxTrailLength: 0 },
  });
}

function wipers(): WorldState {
  const arm = 1.25;
  const gap = 0.3;
  const blade = 0.6;
  const crank = 0.21;
  const p1 = pin('p1', -1.35, -1.35);
  const p2 = pin('p2', p1.x + gap, p1.y);
  const p3 = pin('p3', 1.35, p1.y);
  // 腕を横から押す角。腕がまっすぐ立つときの、支点から見た位置
  const horn = { x: -0.12, y: 0.4 };
  const center = { x: 0.1, y: p1.y + horn.y - crank };
  const middle = { x: p1.x + horn.x, y: p1.y + horn.y };
  const drive = Math.sqrt(distance(center, middle) ** 2 - crank ** 2);
  // 腕がいちばん左へ振れて、一瞬止まる所から始める
  const start = circleIntersection(p1, Math.hypot(horn.x, horn.y), center, drive + crank, 1);
  const turn = Math.atan2(start.y - p1.y, start.x - p1.x) - Math.atan2(horn.y, horn.x);
  const make = (id: string, pivot: Vec2, x: number, y: number, color: string, radius = 5) =>
    pt(id, pivot.x + x * Math.cos(turn) - y * Math.sin(turn), pivot.y + x * Math.sin(turn) + y * Math.cos(turn), {
      mass: 0.2,
      radius,
      color,
    });
  // 左: 平行な 2 本の腕
  const h1 = make('h1', p1, horn.x, horn.y, SLATE);
  const a1 = make('a1', p1, 0, arm, PALE);
  const a2 = make('a2', p2, 0, arm, PALE);
  const edge = (id: string, dy: number) => pt(id, (a1.x + a2.x) / 2, a1.y + dy, { mass: 0.2, radius: 7, color: PINK });
  const top = edge('top', blade);
  const low = edge('low', -blade);
  // 右: 1 本の腕に刃を固定する
  const h2 = make('h2', p3, horn.x, horn.y, SLATE);
  const top2 = make('top2', p3, 0, arm + blade, SKY, 7);
  const low2 = make('low2', p3, 0, arm - blade, SKY, 7);
  const disc = body('disc', circle(0.26), center.x, center.y, {
    angle: Math.atan2(h1.y - center.y, h1.x - center.x),
    motionType: 'kinematic',
    kinematic: { vx: 0, vy: 0, omega: 2.2, ampX: 0, ampY: 0, freq: 1 },
    color: AMBER,
  });
  return world({
    particles: [p1, p2, a1, a2, top, low, h1, p3, h2, top2, low2],
    bodies: [disc],
    rods: [
      rodBetween(p1, a1),
      rodBetween(p1, h1),
      rodBetween(h1, a1),
      rodBetween(p2, a2),
      rodBetween(a1, a2),
      rodBetween(a1, top),
      rodBetween(a2, top),
      rodBetween(a1, low),
      rodBetween(a2, low),
      rodBetween(p3, h2),
      rodBetween(p3, top2),
      rodBetween(h2, top2),
      rodBetween(h2, low2),
      rodBetween(low2, top2),
      { id: 'r_drive1', aId: 'disc', aLocal: { x: crank, y: 0 }, bId: 'h1', length: drive },
      { id: 'r_drive2', aId: 'h1', bId: 'h2', length: distance(h1, h2) },
    ],
    settings: { gravityEnabled: false, substeps: 40, maxTrailLength: 100 },
  });
}

function trebuchet(): WorldState {
  const [short, long, sling, hang] = [0.4, 1.6, 1.15, 0.45];
  const pivot = pin('pivot', 0, 1.3);
  const angle = Math.asin((pivot.y - 0.1) / long);
  const toward = (id: string, s: number, mass: number) =>
    pt(id, s * Math.cos(angle), pivot.y + s * Math.sin(angle), { mass, radius: 5, color: AMBER });
  const tip = toward('tip', -long, 0.1);
  const front = toward('front', short, 0.2);
  // 腕が曲がらないように、支点の横の点と結んで三角形にする
  const brace = pt('brace', -0.35 * Math.cos(angle) - 0.25 * Math.sin(angle), pivot.y - 0.35 * Math.sin(angle) + 0.25 * Math.cos(angle), {
    mass: 0.1,
    radius: 4,
    color: AMBER,
  });
  const ballY = 0.08;
  const ball = pt('ball', tip.x + Math.sqrt(sling ** 2 - (tip.y - ballY) ** 2), ballY, { color: PINK, radius: 10 });
  const weight = pt('weight', front.x, front.y - hang, { mass: 10, color: SLATE, radius: 26 });
  return world({
    particles: [pivot, tip, front, brace, weight, ball],
    rods: [
      rodBetween(pivot, tip),
      rodBetween(pivot, front),
      rodBetween(pivot, brace),
      rodBetween(brace, tip),
      rodBetween(brace, front),
    ],
    ropes: [
      { id: 'rp_weight', aId: 'front', bId: 'weight', length: hang },
      { id: 'rp_sling', aId: 'tip', bId: 'ball', length: sling },
    ],
    walls: [wall('ground', -3, 0, 3, 0, 0, 1)],
    events: [
      {
        id: 'release',
        trigger: { kind: 'time', time: RELEASE_TIME },
        action: { kind: 'remove', targetKind: 'rope', targetId: 'rp_sling' },
      },
    ],
    settings: { substeps: 40, airDrag: 0, maxTrailLength: 400 },
  });
}

/** 投げ紐の外れる時刻 (s)。玉が斜め上へ向いた瞬間に合わせてある */
const RELEASE_TIME = 1.08;

function ferrisWheel(): WorldState {
  const center = pin('center', 0, 0.25);
  const radius = 1.35;
  const spin = 0.5;
  const count = 8;
  const colors = [SKY, PINK, GREEN, AMBER];
  const seats = Array.from({ length: count }, (_, i) => {
    const a = (i / count) * 2 * Math.PI;
    const [dx, dy] = [radius * Math.cos(a), radius * Math.sin(a)];
    const speed = { vx: -spin * dy, vy: spin * dx };
    const rim = pt(`rim${i}`, center.x + dx, center.y + dy, { ...speed, mass: 1, radius: 4, color: SLATE });
    const cabin = body(`cabin${i}`, rect(0.36, 0.24), rim.x, rim.y - 0.3, { ...speed, mass: 0.3, color: colors[i % 4] });
    return { rim, cabin };
  });
  const rims = seats.map(({ rim }) => rim);
  return world({
    particles: [center, ...rims],
    bodies: seats.map(({ cabin }) => cabin),
    rods: [
      ...rims.map((rim) => rodBetween(center, rim)),
      ...rims.map((rim, i) => rodBetween(rim, rims[(i + 1) % count])),
      ...seats.flatMap(({ rim, cabin }) =>
        [-1, 1].map((side) => ({
          id: `r_${cabin.id}_${side}`,
          aId: rim.id,
          bId: cabin.id,
          bLocal: { x: side * 0.15, y: 0.12 },
          length: Math.hypot(0.15, 0.18),
        }))
      ),
    ],
    settings: { maxTrailLength: 0 },
  });
}

function overbalancedWheel(): WorldState {
  const center = { x: 0, y: 0.2 };
  const radius = 0.9;
  const length = 0.62;
  const count = 8;
  const spin = -3;
  const wheel = body('wheel', circle(radius), center.x, center.y, { mass: 1, omega: spin, color: PALE });
  const arms = Array.from({ length: count }, (_, i) => {
    const a = ((i + 0.5) / count) * 2 * Math.PI;
    const local = { x: (radius + 0.05) * Math.cos(a), y: (radius + 0.05) * Math.sin(a) };
    // 右側では外へ開き、左側では輪に沿ってたたまれる
    const fold = Math.cos(a) > 0 ? 0 : 90 * DEG;
    const angle = a + fold;
    const x = center.x + local.x + (length / 2) * Math.cos(angle);
    const y = center.y + local.y + (length / 2) * Math.sin(angle);
    return {
      arm: body(`arm${i}`, rect(length, 0.09), x, y, {
        angle,
        mass: 0.5,
        omega: spin,
        vx: -spin * (y - center.y),
        vy: spin * (x - center.x),
        restitution: 0,
        friction: 0.2,
        color: i === 0 ? PINK : AMBER,
      }),
      joint: hinge(`h_arm${i}`, 'wheel', local, { x: -length / 2, y: 0 }, {
        bodyBId: `arm${i}`,
        noCollide: true,
        restAngle: a,
        limitEnabled: true,
        limitLower: 0,
        limitUpper: 90 * DEG,
      }),
    };
  });
  return world({
    bodies: [wheel, ...arms.map(({ arm }) => arm)],
    hinges: [hinge('h_wheel', 'wheel', CENTER, center), ...arms.map(({ joint }) => joint)],
    settings: { substeps: 60, maxTrailLength: 0 },
  });
}

function marbleRun(): WorldState {
  const [upper, floor] = [-0.85, -1.45];
  const r = 0.42;
  const loop = { x: -0.75, y: upper + r };
  const start = { x: -2.6, height: 1.55 };
  // ループを回って下りてくる玉が通る、すき間の左右の端
  const gap = { left: loop.x - r - 0.02, right: loop.x - r + 0.16 };
  const run = gap.left - start.x;
  const slope: Vec2[] = Array.from({ length: 51 }, (_, i) => ({
    x: start.x + (run * i) / 50,
    y: upper + start.height * (1 - i / 50) ** 2,
  }));
  const ringPoints: Vec2[] = [{ x: gap.right, y: upper - 0.01 }];
  for (let i = 0; i <= 70; i++) {
    const a = ((270 * i) / 70) * DEG;
    ringPoints.push({ x: loop.x + r * Math.sin(a), y: loop.y - r * Math.cos(a) });
  }
  ringPoints.push({ x: loop.x - r, y: upper + 0.17 });
  // 下の道は、ドミノの上のほうに当たる高さで終わる
  const turn = 0.2;
  const level = -1.12;
  const lower: Vec2[] = [];
  for (let i = 0; i <= 30; i++) {
    const a = 180 * DEG + ((90 * i) / 30) * DEG;
    lower.push({ x: loop.x - r + turn + turn * Math.cos(a), y: level + turn + turn * Math.sin(a) });
  }
  lower.push({ x: -0.5, y: level });
  const u = 0.05;
  const at = { x: start.x + run * u, y: upper + start.height * (1 - u) ** 2 };
  const grade = (-2 * start.height * (1 - u)) / run;
  const lift = 0.072 / Math.hypot(grade, 1);
  const marble = pt('marble', at.x - grade * lift, at.y + lift, { mass: 0.3, color: PINK, radius: 9 });
  const heights = [0.56, 0.58, 0.61, 0.65, 0.72];
  const dominoes = heights.map((h, i) =>
    body(`domino${i}`, rect(0.09, h), -0.2 + i * 0.25, floor + h / 2, {
      mass: i === heights.length - 1 ? 1 : 0.3,
      restitution: 0,
      friction: 0.3,
      color: VIOLET,
    })
  );
  const pivot = { x: 1.87, y: floor + 0.17 };
  const half = 0.66;
  const tilt = -Math.asin(0.135 / half);
  const plank = body('plank', rect(2 * half, 0.06), pivot.x, pivot.y, {
    angle: tilt,
    mass: 0.2,
    restitution: 0,
    friction: 0.8,
    color: AMBER,
  });
  const seat = localToWorld(plank, { x: half - 0.12, y: 0.03 + 0.08 });
  const jumper = body('jumper', rect(0.16, 0.16), seat.x, seat.y, {
    angle: tilt,
    mass: 0.06,
    restitution: 0,
    friction: 0.8,
    color: SKY,
  });
  return world({
    particles: [marble],
    bodies: [...dominoes, plank, jumper],
    hinges: [hinge('h_plank', 'plank', CENTER, pivot)],
    curves: [rampCurve('slope', slope, 0, SLATE), rampCurve('loop', ringPoints, 0, SLATE), rampCurve('lower', lower, 0, SLATE)],
    walls: [wall('floor', loop.x - r, floor, 2.7, floor, 0, 0.6), wall('end', 2.7, floor, 2.7, 1.6, 0.2, 0)],
    settings: { substeps: 40, particleRestitution: 0.1, maxTrailLength: 200 },
  });
}
