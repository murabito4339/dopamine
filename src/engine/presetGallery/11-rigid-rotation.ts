import {
  AMBER,
  body,
  CENTER,
  definePresets,
  DEG,
  floorBody,
  GREEN,
  hinge,
  localToWorld,
  pin,
  PINK,
  pt,
  rampCurve,
  rodBetween,
  SKY,
  SLATE,
  springBetween,
  wall,
  world,
} from '../presetKit';
import type { BodyShape, HingeJoint, RigidBody, Rod, Thruster, Vec2, WallLine, WorldState } from '../types';

export default definePresets({
  field: '力学',
  category: '剛体の回転',
  presets: [
    {
      id: 'rrot-disc-and-ring',
      name: '中身の詰まった円盤と輪',
      description:
        '質量も半径も同じ 2 つを、同じ坂の同じ所から放します。上の青は中身の詰まった円盤、下の赤紫は重さのほとんどを縁の 6 つのおもり (黄) に集めた輪です。輪は回すのに多くのエネルギーが要るので、進むのが遅く、後から着きます。',
      build: discAndRing,
    },
    {
      id: 'rrot-steep-slope-slip',
      name: '坂が急だと滑りながら転がる',
      description:
        'どちらの坂も、摩擦係数は 0.2 です。tanθ が 3 × 0.2 = 0.6 (31°) より小さい 15° の左の坂では、円盤は滑らずに転がります。45° の右の坂では摩擦が足りず、回転が進む速さに追いつかないまま、滑りながら下ります。',
      build: steepSlopeSlip,
    },
    {
      id: 'rrot-slide-to-roll',
      name: '滑る玉が転がり始めるまで',
      description:
        '2 つの円盤を、回さずに同じ 2 m/s で床に滑らせます。摩擦が進む速さを減らして回転を速め、2 つがそろうと転がり始めます。摩擦係数が 0.1 でも 0.3 でも、転がり始めた後の速さは、同じ初速の 2/3 (約 1.33 m/s) です。',
      build: slideToRoll,
    },
    {
      id: 'rrot-backspin',
      name: '逆回転で戻ってくる円盤',
      description:
        '2 つの円盤が、同じ速さで右へ出発します。上の円盤は強い逆回転をしているので、止まった後も摩擦が左向きに押し続け、手前へ転がって戻ります。回転のない下の円盤は、右へ転がっていきます。',
      build: backspin,
    },
    {
      id: 'rrot-cue-height',
      name: '玉のどこを突くか',
      description:
        '同じ強さで右へ突いた直後の 3 つの円盤です。上は中心、中は半径の 1/2 だけ上、下は半径の 0.9 倍だけ上を突きました。中心を突くと滑って 2/3 の速さに落ち、1/2 上ならそのまま転がり、もっと上なら余った回転で速くなります。',
      build: cueHeight,
    },
    {
      id: 'rrot-falling-tip',
      name: '倒れる棒の先は g より速く落ちる',
      description:
        '左の端をちょうつがいで留めた棒と、棒の先と同じ高さの玉を、同時に放します。棒の先は重心より速く動くので、加速度が g を超え、自由落下する玉より先に下へ着きます。',
      build: fallingTip,
    },
    {
      id: 'rrot-falling-stick',
      name: 'なめらかな床で倒れる棒',
      description:
        'どちらの棒も、同じだけ傾けて放します。左のなめらかな床では、横の力が働かないので、重心は縦の線に沿って真下へ落ち、足が左へ滑ります。摩擦のある右の床では、足が止まっているので、重心が右へずれて倒れます。',
      build: fallingStick,
    },
    {
      id: 'rrot-sliding-ladder',
      name: '壁を滑り落ちるはしご',
      description:
        '壁も床もなめらかなので、はしごは立っていられずに滑り落ちます。上の端は、始めの高さの 2/3 (灰色の線) まで下がった所で壁から離れ、その後は壁に触れずに倒れます。',
      build: slidingLadder,
    },
    {
      id: 'rrot-center-of-percussion',
      name: '打たれても手に響かない点',
      description:
        '真上から見た 3 本の棒に、同じ玉を下から当てます。左の端の黄色い点が、手で持つ所です。真ん中を打つと黄色は上へ、右の端を打つと下へ、いきなり動きます。中央の棒のように左から約 2/3 の所を打つと、黄色は打った瞬間にはほとんど動きません。',
      build: centerOfPercussion,
    },
    {
      id: 'rrot-ball-hits-rod',
      name: '棒の端に当たる玉',
      description:
        '真上から見て、止まった棒に同じ玉を同じ速さで当てます。上の棒は真ん中に当てたので、回らずに進みます。下の棒は端に当てたので、進みながら回ります。どちらも「解析」タブの運動量と角運動量は変わりません。',
      build: ballHitsRod,
    },
    {
      id: 'rrot-pull-arms-in',
      name: '腕を縮めると速く回る',
      description:
        '棒で外に留めた 2 つのおもりが、中心のまわりをゆっくり回っています。3 秒後に棒を外すと、ばねがおもりを内側へ引き、回転が何倍も速くなります。引く力は中心を向くので、「解析」タブの角運動量は変わりません。',
      build: pullArmsIn,
    },
    {
      id: 'rrot-reaction-wheel',
      name: '宇宙で車輪を回すと体が逆に回る',
      description:
        '宇宙に浮かぶ青い箱の中で、モーターが黄色の車輪を左回りに回します。箱は反作用で右回りに回り始めます。車輪と箱の回転は打ち消し合い、「解析」タブの角運動量は 0 のままです。',
      build: reactionWheel,
    },
    {
      id: 'rrot-touching-discs',
      name: '触れ合う 2 つの円盤',
      description:
        '回っている大きな円盤の上に、止まった小さな円盤が載ります。始めは滑り、摩擦が大きい方を遅く、小さい方を速くします。縁の速さがそろうと滑らなくなり、小さい円盤は逆向きに 2 倍の角速度で回り続けます。',
      build: touchingDiscs,
    },
    {
      id: 'rrot-uphill-disc',
      name: '坂を上るように見える円盤',
      description:
        '10° の坂に、円盤を 2 つ置きました。重さが均一な青い円盤は、坂を下ります。片側に重いおもり (黄) を付けた赤紫の円盤は、おもりが下がる向きに回るので、坂の上へ転がります。円盤の中心は上がりますが、全体の重心は下がっています。',
      build: uphillDisc,
    },
    {
      id: 'rrot-hopping-wheel',
      name: '片寄った輪の跳躍',
      description:
        '縁の近くに重いおもり (黄) を付けた輪を、おもりを真上にして転がします。遅い上の輪は、床に着いたまま転がります。速い下の輪は、おもりが上を回るときに輪を引き上げる力が重さを超え、床から跳ね上がります。',
      camera: { x: 0, y: 0.2, pixelsPerMeter: 85, minWidth: 6 },
      build: hoppingWheel,
    },
    {
      id: 'rrot-accelerating-board',
      name: '加速する板の上の円盤',
      description:
        '長い板を、一定の力で右へ引きます。上に載せた円盤は、滑らずに左回りに転がりながら、板の加速度の 1/3 で、板と同じ右向きに進みます。床から見ると右へ、板から見ると左へ動きます。',
      build: acceleratingBoard,
    },
    {
      id: 'rrot-cycloid-trace',
      name: '車輪の縁の点が描く線',
      description:
        '滑らずに転がる車輪の中心は、まっすぐ進みます。縁の点 (赤紫) は、サイクロイドという山形の線を描きます。床に着く所で線がとがるのは、そこで点の速さがほぼ 0 になるからです。',
      build: cycloidTrace,
    },
    {
      id: 'rrot-valley-roll',
      name: '丸い谷を転がる円盤',
      description:
        '同じ丸い谷を、左では円盤が転がり、右では玉が滑って往復します。円盤は回転にもエネルギーを使うので、周期が √1.5 ≒ 1.22 倍長く、だんだん遅れていきます。',
      build: valleyRoll,
    },
    {
      id: 'rrot-leaving-cylinder',
      name: '大きな円柱から転がり落ちる円柱',
      description:
        '頂上の近くから、右の青い円柱は滑らずに転がり、左の赤紫の円柱は摩擦なしで滑ります。灰色の線は、理論で離れる所です。転がる青は頂上から約 55° (cosθ = 4/7) で離れ、滑る赤紫は、もっと早い約 48° (cosθ = 2/3) で離れます。',
      build: leavingCylinder,
    },
    {
      id: 'rrot-spin-bounce',
      name: '回転する球のバウンド',
      description:
        '3 つの円盤を、同じ高さから真下に落とします。右回りの左の円盤は、床の摩擦で右へ跳ねます。回転のない中央は真上へ、左回りの右の円盤は左へ跳ねます。横へ動いた分だけ、回転は遅くなります。',
      build: spinBounce,
    },
    {
      id: 'rrot-wheelie',
      name: '加速で前輪が浮く車',
      description:
        '後輪だけをモーターで回す、同じ車が 2 台です。弱い力で加速する上の車は、前輪が地面に着いたままです。強い力で加速する下の車は、後輪が地面を押す力が車を後ろへ回し、前輪が浮き上がります。',
      camera: { x: 0, y: 0.1, pixelsPerMeter: 72, minWidth: 6 },
      build: wheelie,
    },
    {
      id: 'rrot-hard-braking',
      name: '急ブレーキで前のめりになる車',
      description:
        '同じ速さで走る 2 台が、出発と同時にブレーキをかけます。弱いブレーキの上の車は、前後の車輪が着いたまま止まります。強いブレーキの下の車は、重さが前輪にかかって前のめりになり、後輪が浮き上がります。',
      camera: { x: 0, y: 0.1, pixelsPerMeter: 95, minWidth: 5 },
      build: hardBraking,
    },
    {
      id: 'rrot-door-handle',
      name: '同じ力でも、取っ手が遠いほど速く開く',
      description:
        '真上から見た 3 枚の扉を、左の端のちょうつがいから 0.3 m、0.6 m、0.9 m の所で、同じ力で押します。力のモーメントは距離に比例するので、遠い所を押した右の扉がいちばん早く 90° まで開きます。',
      build: doorHandle,
    },
  ],
});

const rect = (width: number, height: number): BodyShape => ({ kind: 'rect', width, height });
const disc = (radius: number): BodyShape => ({ kind: 'circle', radius });
const STILL = { maxTrailLength: 0 };
const TOP_VIEW = { gravityEnabled: false };

const fixed = (id: string, shape: BodyShape, x: number, y: number, opt: Partial<RigidBody> = {}) =>
  body(id, shape, x, y, { motionType: 'static', mass: 100, restitution: 0, color: SLATE, ...opt });

/** 円盤の中に、向きを変えずに埋め込んだ小さなおもり。床などには触れない大きさにする */
function embed(id: string, host: RigidBody, local: Vec2, radius: number, mass: number, color: string): { weight: RigidBody; joint: HingeJoint } {
  const at = localToWorld(host, local);
  return {
    weight: body(id, disc(radius), at.x, at.y, {
      mass,
      color,
      vx: host.vx - host.omega * (at.y - host.y),
      vy: host.vy + host.omega * (at.x - host.x),
      omega: host.omega,
    }),
    joint: hinge(`${id}_hold`, host.id, local, CENTER, {
      bodyBId: id,
      noCollide: true,
      restAngle: -host.angle,
      limitEnabled: true,
      limitLower: 0,
      limitUpper: 0,
    }),
  };
}

const push = (id: string, targetId: string, force: number, localOffset: Vec2, localAngle: number): Thruster => ({
  id,
  targetKind: 'body',
  targetId,
  localOffset,
  localAngle,
  mode: 'constant',
  force,
  oscAmplitude: 0,
  oscFreq: 1,
  manualActive: false,
});

/** 下り坂。上の端 (x, y) から、角度 tilt で length だけ下る。面から r だけ浮かせた点も求める */
function slope(id: string, x: number, y: number, tilt: number, length: number, friction: number) {
  const [ux, uy] = [Math.cos(tilt), -Math.sin(tilt)];
  const on = (along: number, r: number): Vec2 => ({ x: x + along * ux - r * uy, y: y + along * uy + r * ux });
  const end = on(length, 0);
  return { on, end, line: wall(id, x, y, end.x, end.y, 0, friction) };
}

function discAndRing(): WorldState {
  const r = 0.32;
  const tilt = 9 * DEG;
  const lanes = [
    { id: 'disc', y: 1.7, color: SKY },
    { id: 'ring', y: -0.5, color: PINK },
  ].map(({ id, y, color }) => {
    const s = slope(`${id}_slope`, -2.6, y, tilt, 5.1, 1);
    const at = s.on(0.4, r + 0.0005);
    const isRing = id === 'ring';
    const host = body(id, disc(r), at.x, at.y, { mass: isRing ? 0.2 : 2, friction: 0.6, restitution: 0, color });
    const weights = isRing
      ? Array.from({ length: 6 }, (_, i) => {
          const a = i * 60 * DEG;
          return embed(`w${i}`, host, { x: 0.27 * Math.cos(a), y: 0.27 * Math.sin(a) }, 0.045, 0.3, AMBER);
        })
      : [];
    return { host, weights, walls: [s.line, wall(`${id}_stop`, s.end.x, s.end.y, s.end.x, s.end.y + 0.9, 0, 0)] };
  });
  return world({
    bodies: lanes.flatMap((l) => [l.host, ...l.weights.map((w) => w.weight)]),
    hinges: lanes.flatMap((l) => l.weights.map((w) => w.joint)),
    walls: lanes.flatMap((l) => l.walls),
    settings: STILL,
  });
}

function steepSlopeSlip(): WorldState {
  const r = 0.25;
  const floorY = -1.6;
  const lanes = [
    { id: 'gentle', x: -2.65, tilt: 15 * DEG, length: 2.3, color: SKY },
    { id: 'steep', x: 0.35, tilt: 45 * DEG, length: 2.3, color: PINK },
  ].map(({ id, x, tilt, length, color }) => {
    const s = slope(`${id}_slope`, x, floorY + length * Math.sin(tilt), tilt, length, 1);
    const at = s.on(0.15, r + 0.0005);
    return {
      disc: body(id, disc(r), at.x, at.y, { friction: 0.04, restitution: 0, color }),
      walls: [s.line, wall(`${id}_floor`, s.end.x, s.end.y, s.end.x + 0.45, s.end.y, 0, 1), wall(`${id}_stop`, s.end.x + 0.45, s.end.y, s.end.x + 0.45, s.end.y + 0.7, 0, 0)],
    };
  });
  return world({ bodies: lanes.map((l) => l.disc), walls: lanes.flatMap((l) => l.walls), settings: STILL });
}

/** 円盤が転がる、水平な段。friction は円盤と床の摩擦係数 */
function lane(id: string, y: number, r: number, friction: number, opt: Partial<RigidBody>, half = 2.6) {
  return {
    disc: body(id, disc(r), -half + r + 0.1, y + r, { friction: friction * friction, restitution: 0, ...opt }),
    walls: [
      wall(`${id}_floor`, -half, y, half, y, 0, 1),
      wall(`${id}_left`, -half, y, -half, y + 2 * r, 0, 0),
      wall(`${id}_right`, half, y, half, y + 2 * r, 0, 0),
    ],
  };
}
const lanesWorld = (lanes: { disc: RigidBody; walls: WallLine[] }[]) =>
  world({ bodies: lanes.map((l) => l.disc), walls: lanes.flatMap((l) => l.walls), settings: STILL });

function slideToRoll(): WorldState {
  return lanesWorld([
    lane('slick', 0.4, 0.35, 0.1, { vx: 2, color: SKY }),
    lane('rough', -1.2, 0.35, 0.3, { vx: 2, color: PINK }),
  ]);
}

function backspin(): WorldState {
  const r = 0.35;
  return lanesWorld([
    lane('spinning', 0.4, r, 0.25, { x: -1.2, vx: 2.2, omega: 8 / r, color: PINK }),
    lane('plain', -1.2, r, 0.25, { x: -1.2, vx: 2.2, color: SKY }),
  ]);
}

function cueHeight(): WorldState {
  const [r, v] = [0.3, 1.5];
  return lanesWorld(
    [
      { id: 'center', y: 1.1, height: 0, color: SKY },
      { id: 'half', y: -0.2, height: 0.5, color: GREEN },
      { id: 'top', y: -1.5, height: 0.9, color: PINK },
    ].map(({ id, y, height, color }) =>
      // 力積 mv を高さ height·r に受けると、角速度は mv·height·r / I になる
      lane(id, y, r, 0.15, { vx: v, omega: (-2 * v * height) / r, color })
    )
  );
}

function fallingTip(): WorldState {
  const length = 2.2;
  const angle = 30 * DEG;
  const pivot = { x: -1.3, y: -0.6 };
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const floorY = pivot.y - 0.06;
  return world({
    bodies: [
      body('stick', rect(length, 0.08), pivot.x + (length / 2) * cos, pivot.y + (length / 2) * sin, {
        angle,
        restitution: 0,
        color: SKY,
      }),
      fixed('ground', rect(3.6, 0.2), pivot.x + 1.6, floorY - 0.1),
    ],
    particles: [pt('ball', pivot.x + length * cos + 0.16, pivot.y + length * sin, { color: PINK, radius: 8 })],
    hinges: [
      hinge('pivot', 'stick', { x: -length / 2, y: 0 }, pivot, { limitEnabled: true, limitLower: 1.2 * DEG, limitUpper: Math.PI }),
    ],
    settings: { maxTrailLength: 0, particleRestitution: 0, substeps: 48 },
  });
}

function fallingStick(): WorldState {
  const [length, floorY, tilt] = [1.7, -1, 8 * DEG];
  const setups = [
    { id: 'smooth', x: -1.4, friction: 0, color: SKY },
    { id: 'rough', x: 1, friction: 1.4, color: PINK },
  ].map(({ id, x, friction, color }) => {
    const top = pin(`${id}_top`, x, floorY + 2.1);
    const bottom = pin(`${id}_bottom`, x, floorY - 0.32);
    return {
      stick: body(id, rect(0.07, length), x, floorY + (length / 2) * Math.cos(tilt) + 0.035 * Math.sin(tilt), {
        angle: -tilt,
        friction,
        restitution: 0,
        color,
      }),
      ground: fixed(`${id}_ground`, rect(2.3, 0.16), x + 0.05, floorY - 0.08, { friction }),
      pins: [top, bottom],
      line: rodBetween(top, bottom),
    };
  });
  return world({
    bodies: setups.flatMap((s) => [s.ground, s.stick]),
    particles: setups.flatMap((s) => s.pins),
    rods: setups.map((s) => s.line),
    settings: STILL,
  });
}

function slidingLadder(): WorldState {
  const [length, thick, angle] = [2.6, 0.05, 78 * DEG];
  const [wallX, floorY] = [-1.3, -1.4];
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const top = floorY + length * sin + thick * cos;
  const markY = floorY + (2 / 3) * (length * sin);
  const marks = [pin('m1', wallX - 0.55, markY), pin('m2', wallX - 0.1, markY)];
  return world({
    bodies: [
      body('ladder', rect(length, thick), wallX + (length / 2) * cos + (thick / 2) * sin, floorY + (length / 2) * sin + (thick / 2) * cos, {
        angle: Math.PI - angle,
        friction: 0,
        restitution: 0,
        color: SKY,
      }),
    ],
    particles: marks,
    rods: [rodBetween(marks[0], marks[1])],
    walls: [
      wall('wall', wallX, top + 0.5, wallX, floorY, 0, 0),
      wall('floor', wallX, floorY, 2.6, floorY, 0, 0),
      wall('end', 2.6, floorY, 2.6, floorY + 0.4, 0, 0),
    ],
    settings: { maxTrailLength: 200, substeps: 40 },
  });
}

function centerOfPercussion(): WorldState {
  const length = 1;
  const hand = length / 2 + 0.06;
  const calm = length ** 2 / (12 * hand);
  const setups = [
    { id: 'middle', x: -1.75, at: 0, color: SKY },
    { id: 'calm', x: 0.05, at: calm, color: GREEN },
    { id: 'tip', x: 1.85, at: 0.43, color: PINK },
  ].map(({ id, x, at, color }) => {
    const y = 0.2;
    const bar = body(id, rect(length, 0.08), x, y, { mass: 1, restitution: 0.5, color });
    const grip = pt(`${id}_hand`, x - hand, y, { mass: 0.0005, radius: 5, color: AMBER });
    return {
      bar,
      particles: [grip, pt(`${id}_ball`, x + at, y - 1.2, { vy: 1.5, mass: 0.3, radius: 8, color: SLATE })],
      rods: [-1, 1].map(
        (side): Rod => ({
          id: `${id}_grip${side}`,
          aId: id,
          aLocal: { x: -length / 2, y: side * 0.04 },
          bId: grip.id,
          length: Math.hypot(hand - length / 2, 0.04),
        })
      ),
    };
  });
  return world({
    bodies: setups.map((s) => s.bar),
    particles: setups.flatMap((s) => s.particles),
    rods: setups.flatMap((s) => s.rods),
    settings: { ...TOP_VIEW, particleRestitution: 0.5, maxTrailLength: 240 },
  });
}

function ballHitsRod(): WorldState {
  const setups = [
    { id: 'center', y: 1.1, at: 0, color: SKY },
    { id: 'edge', y: -1.1, at: 0.5, color: PINK },
  ];
  return world({
    bodies: setups.map(({ id, y, color }) => body(id, rect(0.12, 1.2), -0.9, y, { mass: 1, restitution: 1, friction: 0, color })),
    particles: setups.map(({ id, y, at }) => pt(`${id}_ball`, -2.4, y + at, { vx: 1.5, mass: 0.25, radius: 8, color: AMBER })),
    settings: { ...TOP_VIEW, particleRestitution: 1, particleFriction: 0, maxTrailLength: 200 },
  });
}

function pullArmsIn(): WorldState {
  const [r, omega] = [1.6, 0.8];
  const hub = pin('hub', 0, 0.2);
  const weights = [-1, 1].map((side) =>
    pt(`weight${side}`, side * r, 0.2, { vy: side * omega * r, mass: 1, color: PINK, radius: 14 })
  );
  const rods = weights.map((w) => rodBetween(hub, w));
  return world({
    particles: [hub, ...weights],
    rods,
    springs: weights.map((w) => springBetween(hub, w, 14, 4, 0.2)),
    events: rods.map((rod) => ({
      id: `free_${rod.id}`,
      trigger: { kind: 'time' as const, time: 3 },
      action: { kind: 'remove' as const, targetKind: 'rod' as const, targetId: rod.id },
    })),
    settings: { ...TOP_VIEW, maxTrailLength: 90 },
  });
}

function reactionWheel(): WorldState {
  return world({
    bodies: [
      body('ship', rect(1.7, 1.2), 0, 0.2, { mass: 2, color: SKY }),
      body('wheel', disc(0.45), 0, 0.2, { mass: 2, color: AMBER }),
    ],
    hinges: [
      hinge('motor', 'ship', CENTER, CENTER, {
        bodyBId: 'wheel',
        noCollide: true,
        motorEnabled: true,
        motorSpeed: 4,
        maxMotorTorque: 0.2,
      }),
    ],
    settings: { ...TOP_VIEW, maxTrailLength: 0 },
  });
}

function touchingDiscs(): WorldState {
  const [R, r] = [0.8, 0.4];
  const center = { x: 0, y: -0.5 };
  const upper = center.y + R + r + 0.25;
  return world({
    bodies: [
      body('big', disc(R), center.x, center.y, { mass: 2, omega: 8, friction: 0.3, restitution: 0, color: SKY }),
      body('small', disc(r), 0, upper, { mass: 1, friction: 0.3, restitution: 0, color: PINK }),
    ],
    hinges: [hinge('axis', 'big', CENTER, center)],
    // 小さい円盤は、縦の溝に沿ってだけ動く
    sliders: [
      {
        id: 'guide',
        targetId: 'small',
        targetLocal: CENTER,
        x: 0,
        y: upper,
        angle: 90 * DEG,
        limitEnabled: false,
        minOffset: -0.5,
        maxOffset: 0.5,
        lockRotation: false,
        restAngle: 0,
      },
    ],
    settings: { ...STILL, substeps: 60 },
  });
}

function uphillDisc(): WorldState {
  const r = 0.45;
  const s = slope('slope', -2.6, 0.5, 10 * DEG, 5.2, 1);
  const loadedAt = s.on(2.3, r + 0.0005);
  const plainAt = s.on(3.5, r + 0.0005);
  const loaded = body('loaded', disc(r), loadedAt.x, loadedAt.y, { mass: 0.5, friction: 0.8, restitution: 0, color: PINK });
  // 坂の上の側の、やや高い所におもりを置く
  const a = 130 * DEG;
  const { weight, joint } = embed('weight', loaded, { x: 0.32 * Math.cos(a), y: 0.32 * Math.sin(a) }, 0.1, 2.5, AMBER);
  return world({
    bodies: [loaded, weight, body('plain', disc(r), plainAt.x, plainAt.y, { mass: 3, friction: 0.8, restitution: 0, color: SKY })],
    hinges: [joint],
    walls: [s.line, wall('stop', s.end.x, s.end.y, s.end.x, s.end.y + 1, 0, 0)],
    settings: { airDrag: 0.6, maxTrailLength: 0 },
  });
}

function hoppingWheel(): WorldState {
  const r = 0.45;
  const half = 3.9;
  const lanes = [
    { id: 'slow', y: 0.6, v: 1.1, color: SKY },
    { id: 'fast', y: -1.7, v: 3.6, color: PINK },
  ].map(({ id, y, v, color }) => {
    const wheel = body(id, disc(r), -half + r + 0.1, y + r, { vx: v, omega: -v / r, mass: 0.5, friction: 1.5, restitution: 0, color });
    return {
      wheel,
      ...embed(`${id}_weight`, wheel, { x: 0, y: 0.34 }, 0.09, 1.5, AMBER),
      walls: [
        wall(`${id}_floor`, -half, y, half, y, 0, 1),
        wall(`${id}_left`, -half, y, -half, y + 1, 0, 0),
        wall(`${id}_right`, half, y, half, y + 1, 0, 0),
      ],
    };
  });
  return world({
    bodies: lanes.flatMap((l) => [l.wheel, l.weight]),
    hinges: lanes.map((l) => l.joint),
    walls: lanes.flatMap((l) => l.walls),
    settings: { maxTrailLength: 120, substeps: 40 },
  });
}

function acceleratingBoard(): WorldState {
  const [r, floorY] = [0.35, -1];
  const [width, thick] = [3, 0.16];
  const [boardMass, discMass, accel] = [10, 1, 0.5];
  const y = floorY + thick / 2;
  return world({
    bodies: [
      floorBody(floorY - 0.14, 7, 0),
      body('board', rect(width, thick), -1.15, y, { mass: boardMass, friction: 1, restitution: 0, color: AMBER }),
      body('disc', disc(r), -1.15, floorY + thick + r, { mass: discMass, friction: 1, restitution: 0, color: SKY }),
    ],
    walls: [wall('stop', 2.7, floorY, 2.7, floorY + 1, 0, 0), wall('back', -2.8, floorY, -2.8, floorY + 1, 0, 0)],
    // 円盤は板から見て後ろへ逃げるので、質量は 1/3 だけ余分に見える
    thrusters: [push('pull', 'board', (boardMass + discMass / 3) * accel, { x: width / 2, y: 0 }, 0)],
    settings: STILL,
  });
}

function cycloidTrace(): WorldState {
  const [r, v, floorY] = [0.5, 1, -0.9];
  const half = 2.9;
  const wheel = body('wheel', disc(r), -half + r, floorY + r, { vx: v, omega: -v / r, friction: 1, restitution: 0, color: SKY });
  const { weight, joint } = embed('dot', wheel, { x: 0, y: -r + 0.025 }, 0.025, 0.001, PINK);
  return world({
    bodies: [wheel, weight],
    hinges: [joint],
    walls: [wall('floor', -half, floorY, half, floorY, 0, 1), wall('stop', half, floorY, half, floorY + 0.8, 0, 0)],
    settings: { maxTrailLength: 600 },
  });
}

function valleyRoll(): WorldState {
  const [R, r] = [1.25, 0.15];
  const release = 40 * DEG;
  const valley = (id: string, x: number, color: string, friction: number) => ({
    ...rampCurve(
      id,
      Array.from({ length: 81 }, (_, i) => {
        const a = (-65 + (130 * i) / 80) * DEG;
        return { x: x + R * Math.sin(a), y: 0.6 - R * Math.cos(a) };
      }),
      0,
      color
    ),
    friction,
  });
  const at = (x: number) => ({ x: x - (R - r) * Math.sin(release), y: 0.6 - (R - r) * Math.cos(release) });
  const [left, right] = [at(-1.35), at(1.35)];
  return world({
    bodies: [body('disc', disc(r), left.x, left.y, { friction: 1, restitution: 0, color: SKY })],
    particles: [pt('ball', right.x, right.y, { radius: r * 130, color: PINK })],
    curves: [valley('left', -1.35, SLATE, 1), valley('right', 1.35, SLATE, 0)],
    settings: { maxTrailLength: 0, substeps: 32 },
  });
}

function leavingCylinder(): WorldState {
  const [R, r, y] = [1.1, 0.18, -0.6];
  const start = 6 * DEG;
  const small = (id: string, side: 1 | -1, friction: number, color: string) =>
    body(id, disc(r), side * (R + r) * Math.sin(start), y + (R + r) * Math.cos(start), { friction, restitution: 0, color });
  const center = pin('center', 0, y);
  const spoke = (id: string, angle: number) => pin(id, (R - 0.06) * Math.sin(angle), y + (R - 0.06) * Math.cos(angle));
  const marks = [spoke('roll_mark', Math.acos(4 / 7)), spoke('slide_mark', -Math.acos(2 / 3))];
  return world({
    bodies: [
      fixed('big', disc(R), 0, y, { friction: 4, color: AMBER }),
      small('rolling', 1, 4, SKY),
      small('sliding', -1, 0, PINK),
    ],
    particles: [center, ...marks],
    rods: marks.map((m) => rodBetween(center, m)),
    walls: [
      wall('floor', -2.7, y - R, 2.7, y - R, 0, 1),
      wall('end_l', -2.7, y - R, -2.7, y - R + 0.6, 0, 0),
      wall('end_r', 2.7, y - R, 2.7, y - R + 0.6, 0, 0),
    ],
    settings: { maxTrailLength: 200, substeps: 40 },
  });
}

function spinBounce(): WorldState {
  const [r, floorY] = [0.24, -1.4];
  return world({
    bodies: [
      ...[
        { id: 'right', omega: -14, color: SKY },
        { id: 'none', omega: 0, color: AMBER },
        { id: 'left', omega: 14, color: PINK },
      ].map(({ id, omega, color }, i) =>
        body(id, disc(r), -1.9 + i * 1.9, 1.2, { omega, friction: 0.5, restitution: 0.75, color })
      ),
    ],
    walls: [wall('floor', -2.7, floorY, 2.7, floorY, 0, 0.5), wall('end_l', -2.7, floorY, -2.7, 1.6, 0.5, 0), wall('end_r', 2.7, floorY, 2.7, 1.6, 0.5, 0)],
    settings: { maxTrailLength: 150 },
  });
}

/** 右向きの車。(x, y) は後輪が地面に触れる点 */
function car(id: string, x: number, y: number, v: number, color: string, rear: Partial<HingeJoint>, front: Partial<HingeJoint>) {
  const [r, base, height] = [0.22, 0.95, 0.55];
  const chassis = body(id, rect(1.05, 0.5), x + base / 2, y + height, { mass: 4, vx: v, color, restitution: 0 });
  const wheel = (name: string, at: number) =>
    body(`${id}_${name}`, disc(r), x + at, y + r, { mass: 0.3, vx: v, omega: -v / r, friction: 1.6, restitution: 0, color: SLATE });
  const axle = (name: string, side: number, opt: Partial<HingeJoint>) =>
    hinge(`${id}_${name}_axle`, id, { x: (side * base) / 2, y: r - height }, CENTER, { bodyBId: `${id}_${name}`, noCollide: true, ...opt });
  return {
    bodies: [chassis, wheel('rear', 0), wheel('front', base)],
    hinges: [axle('rear', -1, rear), axle('front', 1, front)],
  };
}

function road(id: string, y: number, half: number): WallLine[] {
  return [
    wall(`${id}_road`, -half, y, half, y, 0, 1.6),
    wall(`${id}_end`, half, y, half, y + 0.9, 0, 0),
    wall(`${id}_start`, -half, y, -half, y + 0.9, 0, 0),
  ];
}

function wheelie(): WorldState {
  const half = 4.3;
  const drive = (torque: number) => ({ motorEnabled: true, motorSpeed: -22, maxMotorTorque: torque });
  const lanes = [car('weak', -3.9, 0.7, 0, SKY, drive(2.5), {}), car('strong', -3.9, -1.7, 0, PINK, drive(12), {})];
  return world({
    bodies: lanes.flatMap((l) => l.bodies),
    hinges: lanes.flatMap((l) => l.hinges),
    walls: [...road('weak', 0.7, half), ...road('strong', -1.7, half)],
    settings: STILL,
  });
}

function hardBraking(): WorldState {
  const half = 3.2;
  const brake = (torque: number) => ({ motorEnabled: true, motorSpeed: 0, maxMotorTorque: torque });
  const lanes = [
    car('soft', -2.8, 0.5, 4.2, SKY, brake(1.4), brake(1.4)),
    car('hard', -2.8, -1.7, 4.2, PINK, brake(5), brake(14)),
  ];
  return world({
    bodies: lanes.flatMap((l) => l.bodies),
    hinges: lanes.flatMap((l) => l.hinges),
    walls: [...road('soft', 0.5, half), ...road('hard', -1.7, half)],
    settings: STILL,
  });
}

function doorHandle(): WorldState {
  const length = 1.1;
  const doors = [0.3, 0.6, 0.9].map((at, i) => {
    const pivot = { x: -2.35 + i * 1.7, y: -0.6 };
    const id = `door${i}`;
    return {
      door: body(id, rect(length, 0.08), pivot.x + length / 2, pivot.y, { mass: 2, color: [SKY, GREEN, PINK][i] }),
      joint: hinge(`${id}_hinge`, id, { x: -length / 2, y: 0 }, pivot, { limitEnabled: true, limitLower: 0, limitUpper: 90 * DEG }),
      force: push(`${id}_push`, id, 0.35, { x: at - length / 2, y: -0.04 }, 90 * DEG),
    };
  });
  return world({
    bodies: doors.map((d) => d.door),
    hinges: doors.map((d) => d.joint),
    thrusters: doors.map((d) => d.force),
    settings: { ...TOP_VIEW, maxTrailLength: 0 },
  });
}
