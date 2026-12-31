import {
  AMBER,
  body,
  CENTER,
  definePresets,
  DEG,
  floorBody,
  G0,
  GREEN,
  hinge,
  localToWorld,
  pin,
  PINK,
  pt,
  rodBetween,
  SKY,
  SLATE,
  wall,
  world,
} from '../presetKit';
import type { BodyShape, HingeJoint, Particle, RigidBody, Rod, Rope, Spring, Vec2, WorldState } from '../types';

export default definePresets({
  field: '力学',
  category: '剛体のつり合い',
  presets: [
    {
      id: 'rstat-lever',
      name: 'てこのつり合い',
      description:
        '上の棒は、左の 3 kg が支点から 0.4 m、右の 1 kg が 1.2 m です。力 × 腕の長さが等しいので、水平のままです。下の棒は、同じおもりを両方とも 0.8 m の所に吊るしたので、重い左へ傾きます。',
      build: lever,
    },
    {
      id: 'rstat-two-supports',
      name: 'おもりの位置と 2 つの支え',
      description:
        '左の棒は、おもりを真ん中に下げたので、2 本の糸が同じ 24.5 N で引きます。右の棒は、おもりを左へ寄せたので、近い左の糸が 34 N、右の糸が 15 N になります。糸は力が大きいほど赤くなり、押して選ぶと値が出ます。',
      build: twoSupports,
    },
    {
      id: 'rstat-ladder-angle',
      name: '立てかけたはしご',
      description:
        '壁はなめらかで、床との摩擦係数は 0.4 です。tanθ が 1/(2 × 0.4) = 1.25 より小さいと滑るので、60° (tan = 1.73) の青いはしごは立ち続け、45° (tan = 1) の赤紫のはしごは滑り落ちます。',
      build: ladderAngle,
    },
    {
      id: 'rstat-ladder-climb',
      name: 'はしごのどこまで登れるか',
      description:
        '同じ角度のはしごの、違う高さに人 (黄) が立っています。上に立つほど、壁が押し返す力が増え、それを支える床の摩擦も多く要ります。1/4 と 1/2 の高さなら支えられますが、上の端の近くまで登ると滑り出します。',
      build: ladderClimb,
    },
    {
      id: 'rstat-sign-bracket',
      name: '棒と糸で支える看板',
      description:
        '同じ看板を、壁から突き出した棒と、棒の先を引く糸で支えています。糸と棒の角度を 60°、30°、15° と小さくすると、糸の張力は約 23 N、40 N、78 N、棒を縮める力も約 12 N、35 N、75 N と大きくなります。糸と棒は、力が大きいほど赤くなります。',
      build: signBracket,
    },
    {
      id: 'rstat-slide-or-topple',
      name: '滑るか、倒れるか',
      description:
        '板をゆっくり傾けます。細長い赤紫の箱は、重心が底の端より外へ出る約 16° で倒れます。低い青い箱は倒れず、摩擦係数 0.5 で支えきれなくなる約 27° で滑り出します。',
      camera: { x: 0, y: -0.1, pixelsPerMeter: 130, minWidth: 4 },
      build: slideOrTopple,
    },
    {
      id: 'rstat-push-height',
      name: '押す高さで変わる箱の動き',
      description:
        '同じ箱を、同じ 8 N の力で右へ押し続けます。上の段は底に近い所を押すので、立ったまま滑っていきます。下の段は上のほうを押すので、前の角のまわりに回って倒れます。',
      build: pushHeight,
    },
    {
      id: 'rstat-l-plate',
      name: 'L 字形の板の重心',
      description:
        'L 字形の板を、左は角で、右は長い腕の端で吊るしました。揺れが収まると、板の外にある重心 (小さい玉) が、支点から下げた糸に重なります。どこで吊っても、重心は支点の真下に来ます。',
      build: lPlate,
    },
    {
      id: 'rstat-hung-triangle',
      name: '三角形の板を吊るす',
      description:
        '同じ直角三角形の板を、3 つの角で 1 枚ずつ吊るしました。板には、角と重心を結ぶ 3 本の線を引いてあります。揺れが収まると、おもりを下げた糸が、吊るした角からの線に重なります。3 つの向きの鉛直線は、重心で交わります。',
      build: hungTriangle,
    },
    {
      id: 'rstat-wheel-step',
      name: '段差を越える車輪',
      description:
        '半径 0.4 m の車輪の中心を、おもりの重さ 7.4 N で横に引きます。段の高さが 0.05 m の上の車輪は、5.4 N で足りるので乗り越えます。0.1 m の下の車輪は 8.6 N が必要なので、段に引っかかったままです。',
      build: wheelStep,
    },
    {
      id: 'rstat-cylinder-string',
      name: '坂の上の円柱と糸',
      description:
        '30° の坂に置いた円柱の上端を、坂に平行な糸で留めました。必要な摩擦係数は tan30° の半分の 0.29 です。0.35 の左の円柱は止まったまま、0.2 の右の円柱は足もとが滑り、糸に引かれて回りながらずり落ちます。',
      build: cylinderString,
    },
    {
      id: 'rstat-ball-on-wall',
      name: '糸で壁に留めた球',
      description:
        '同じ 2 kg の球を、長さの違う糸でなめらかな壁に留めました。糸が短いほど傾きが大きくなり、球の重さ 19.6 N を支える張力は、右から約 20 N、22 N、29 N と増えます。壁が球を押す力も増えます。糸は、力が大きいほど赤くなります。',
      build: ballOnWall,
    },
    {
      id: 'rstat-three-logs',
      name: '積んだ 3 本の丸太',
      description:
        '上の丸太は、下の 2 本を外へ押し広げようとします。両側の支えがあるあいだは動きませんが、2 秒後に支えを外すと、下の 2 本が左右へ転がり、上の丸太が床に落ちます。',
      build: threeLogs,
    },
    {
      id: 'rstat-block-overhang',
      name: 'ずらして積む積み木',
      description:
        '上から順に、長さの 1/2、1/4、1/6、1/8 ずつより少し小さくずらして積んであります。左の積み木は、いちばん上がまるごと台の外に出ても落ちません。右は、ずらす幅を 1/2、1/4… より 6% 大きくしたので、いちばん上が落ちます。',
      camera: { x: 0.1, y: 0.1, pixelsPerMeter: 125, minWidth: 4.6 },
      build: blockOverhang,
    },
    {
      id: 'rstat-couple',
      name: '偶力を受ける棒',
      description:
        '重力のない所で、大きさが等しく逆向きの 2 つの力を棒に加え続けます。左は両端に、右は重心と右端に加えました。力の間隔をそろえたので回す働きは同じで、どちらも重心が動かずに、同じ速さで回り始めます。',
      build: couple,
    },
    {
      id: 'rstat-a-frame',
      name: 'ちょうつがいで立てた 2 枚の板',
      description:
        'なめらかな床に立てた 2 枚の板の足を、糸でつないであります。大きく開いた右の板のほうが、糸の張力が大きく、赤くなります。4 秒後に糸を切ると、どちらも足が開いて倒れます。',
      build: aFrame,
    },
    {
      id: 'rstat-yajirobe',
      name: 'やじろべえ',
      description:
        '台の先に立つやじろべえを、25° 傾けて放します。両腕のおもりが支点より低いので、全体の重心は支点の下にあります。傾くと重心が上がるため、倒れずに揺れて、まっすぐな姿勢へ戻ります。',
      build: yajirobe,
    },
    {
      id: 'rstat-roly-poly',
      name: '起き上がりこぼし',
      description:
        'どちらの円盤も、110° 倒して置きました。左の円盤は底に重り (黄) があり、倒すと重心が高くなるので、転がって起き上がり、重りが下に来て止まります。重りのない右の円盤は、倒れた向きのまま動きません。',
      build: rolyPoly,
    },
    {
      id: 'rstat-pivot-height',
      name: '支点の高さと、てんびんの安定',
      description:
        '同じ棒を、同じ 10° だけ傾けて放します。支点が重心より上の左の棒は、揺れながら水平に戻ります。支点が重心にある中央の棒は、傾いたままです。支点が重心より下の右の棒は、ひっくり返ります。',
      build: pivotHeight,
    },
    {
      id: 'rstat-mobile',
      name: 'モビールのつり合い',
      description:
        '3 段の棒が、それぞれの吊り糸のまわりで、重さ × 腕の長さをつり合わせています。下の段の重さの合計が、上の段の片側にかかります。揺らしても、どの棒も水平のまわりで揺れ続けます。',
      build: mobile,
    },
    {
      id: 'rstat-tipping-crane',
      name: '倒れるクレーン',
      description:
        '同じクレーンが、同じ 2 kg のおもりを吊っています。大きい玉は台の重りで、右の足だけを床に留めてあります。左は台の近くに吊るので、立っています。右は遠くに吊ったので、全体の重心が右の足より外へ出て、おもりの側へ倒れます。',
      camera: { x: 0, y: 0.1, pixelsPerMeter: 125, minWidth: 4.6 },
      build: tippingCrane,
    },
    {
      id: 'rstat-truss-bridge',
      name: 'トラス橋の、引かれる棒と押される棒',
      description:
        '三角形に組んだ橋の中央に、おもりを下げてあります。下の棒は引かれ、上の棒は押され、力の大きい棒ほど赤くなります。3 秒後に青いおもりも加わると、いちばん力の大きい棒が耐えられずに外れ、橋が崩れます。',
      camera: { x: 0, y: 0, pixelsPerMeter: 125, minWidth: 4.6 },
      build: trussBridge,
    },
  ],
});

const rect = (width: number, height: number): BodyShape => ({ kind: 'rect', width, height });
const disc = (radius: number): BodyShape => ({ kind: 'circle', radius });
const fixed = (id: string, shape: BodyShape, x: number, y: number, opt: Partial<RigidBody> = {}) =>
  body(id, shape, x, y, { motionType: 'static', mass: 100, restitution: 0, color: SLATE, ...opt });

/** 剛体の点 local から、相手へ張った紐 */
const rope = (id: string, a: RigidBody | Particle, b: RigidBody | Particle, aLocal?: Vec2, bLocal?: Vec2, breakForce?: number): Rope => {
  const from = 'shape' in a ? localToWorld(a, aLocal ?? CENTER) : a;
  const to = 'shape' in b ? localToWorld(b, bLocal ?? CENTER) : b;
  return {
    id,
    aId: a.id,
    bId: b.id,
    ...('shape' in a && { aLocal: aLocal ?? CENTER }),
    ...('shape' in b && { bLocal: bLocal ?? CENTER }),
    length: Math.hypot(to.x - from.x, to.y - from.y),
    ...(breakForce && { breakForce }),
  };
};

const rotate = (v: Vec2, angle: number): Vec2 => ({
  x: v.x * Math.cos(angle) - v.y * Math.sin(angle),
  y: v.x * Math.sin(angle) + v.y * Math.cos(angle),
});
const toLocal = (b: RigidBody, p: Vec2): Vec2 => rotate({ x: p.x - b.x, y: p.y - b.y }, -b.angle);

/** 曲がらない継ぎ目 */
const FIRM: Partial<HingeJoint> = { limitEnabled: true, limitLower: 0, limitUpper: 0 };

/** 2 点で留めて、2 つの剛体を 1 つの硬い物にする */
const weld = (id: string, a: RigidBody, b: RigidBody, points: [Vec2, Vec2]): HingeJoint[] =>
  points.map((p, i) => hinge(`${id}${i}`, a.id, toLocal(a, p), toLocal(b, p), { bodyBId: b.id, noCollide: true }));

/** 支点の摩擦の代わりにする、弱い抵抗 */
const damped = (springDamping: number): Partial<HingeJoint> => ({ springEnabled: true, springK: 0, springDamping });
const STILL = { maxTrailLength: 0 };
/** 触れ合ったまま止まっている物は、細かく計算するほど、ずれにくい */
const STEADY = { maxTrailLength: 0, substeps: 48 };

function lever(): WorldState {
  const parts = [
    { id: 'even', y: 1.6, arms: [0.4, 1.2] },
    { id: 'uneven', y: -0.4, arms: [0.8, 0.8] },
  ].map(({ id, y, arms }) => {
    const bar = body(id, rect(2.8, 0.1), 0, y, { mass: 0.5, color: AMBER });
    const heavy = pt(`${id}_l`, -arms[0], y - 0.6, { mass: 3, color: PINK, radius: 15 });
    const light = pt(`${id}_r`, arms[1], y - 0.6, { mass: 1, color: SKY, radius: 9 });
    return {
      bar,
      weights: [heavy, light],
      ropes: [
        rope(`${id}_rl`, bar, heavy, { x: -arms[0], y: 0 }),
        rope(`${id}_rr`, bar, light, { x: arms[1], y: 0 }),
      ],
      hooks: [-1, 1].map((side) => pin(`${id}_hook${side}`, side * 0.2, y + 0.5)),
    };
  });
  return world({
    bodies: parts.map((p) => p.bar),
    particles: parts.flatMap((p) => [...p.weights, ...p.hooks]),
    ropes: parts.flatMap((p) => p.ropes),
    // 支点は、2 本の棒で上から吊る。重心より少し上に置くと、水平が安定になる
    rods: parts.flatMap((p) =>
      p.hooks.map((h): Rod => ({ id: `r_${h.id}`, aId: h.id, bId: p.bar.id, bLocal: { x: 0, y: 0.04 }, length: Math.hypot(0.2, 0.46) }))
    ),
    walls: [wall('ground', -2, -1.8, 2, -1.8, 0, 1)],
    settings: { airDrag: 0.4, maxTrailLength: 0 },
  });
}

function twoSupports(): WorldState {
  const setups = [
    { id: 'even', x: -1.35, at: 0, color: SKY },
    { id: 'uneven', x: 1.35, at: -0.45, color: PINK },
  ].map(({ id, x, at, color }) => {
    const bar = body(id, rect(1.9, 0.1), x, 0.2, { mass: 1, color: AMBER });
    const hooks = [-1, 1].map((side) => pin(`${id}_hook${side}`, x + side * 0.9, 1.6));
    return {
      bar,
      weight: pt(`${id}_w`, x + at, -0.7, { mass: 4, color, radius: 20 }),
      hooks,
      ropes: hooks.map((h, i) => rope(`${id}_rope${i}`, h, bar, undefined, { x: i ? 0.9 : -0.9, y: 0.05 }, 60)),
    };
  });
  return world({
    bodies: setups.map((s) => s.bar),
    particles: setups.flatMap((s) => [...s.hooks, s.weight]),
    ropes: setups.flatMap((s) => [...s.ropes, rope(`${s.bar.id}_hang`, s.bar, s.weight, { x: s.weight.x - s.bar.x, y: -0.05 })]),
    settings: STILL,
  });
}

/** 右の壁に立てかけたはしご。壁の面の x と、床の面の y、床からの角度を渡す */
function leaning(id: string, wallX: number, floorY: number, angle: number, length: number, opt: Partial<RigidBody>) {
  const thickness = 0.06;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  return body(
    id,
    rect(length, thickness),
    wallX - (length / 2) * cos - (thickness / 2) * sin,
    floorY + (length / 2) * sin + (thickness / 2) * cos,
    { angle, restitution: 0, ...opt }
  );
}

function ladderAngle(): WorldState {
  const floorY = -1.2;
  const mu = 0.4;
  const slick = (id: string, x: number) => fixed(id, rect(0.16, 2.4), x + 0.08, floorY + 1.2, { friction: 0 });
  return world({
    bodies: [
      floorBody(floorY - 0.14, 7, mu),
      slick('wall1', -0.75),
      slick('wall2', 2),
      leaning('steep', -0.75, floorY, 60 * DEG, 2, { friction: mu, mass: 2, color: SKY }),
      leaning('low', 2, floorY, 45 * DEG, 2, { friction: mu, mass: 2, color: PINK }),
    ],
    settings: STILL,
  });
}

function ladderClimb(): WorldState {
  const floorY = -1.1;
  const mu = 0.4;
  const angle = 55 * DEG;
  const length = 1.7;
  const setups = [0.25, 0.5, 0.85].map((height, i) => {
    const wallX = -1 + i * 1.75;
    const ladder = leaning(`ladder${i}`, wallX, floorY, angle, length, { friction: mu, mass: 5, color: SKY });
    const at = (height - 0.5) * length;
    const spot = localToWorld(ladder, { x: at, y: 0.17 });
    const person = pt(`person${i}`, spot.x, spot.y, { mass: 4, color: AMBER, radius: 15 });
    return {
      bodies: [
        fixed(`wall${i}`, rect(0.12, 2.2), wallX + 0.06, floorY + 1.1, { friction: 0 }),
        ladder,
      ],
      person,
      // 硬いばねの足で、はしごに乗せる
      legs: [-0.1, 0.1].map((dx, k): Spring => ({
        id: `leg${i}${k}`,
        aId: ladder.id,
        aLocal: { x: at + dx, y: 0.03 },
        bId: person.id,
        k: 6000,
        damping: 120,
        restLength: Math.hypot(0.1, 0.14),
      })),
    };
  });
  return world({
    bodies: [floorBody(floorY - 0.14, 7, mu), ...setups.flatMap((s) => s.bodies)],
    particles: setups.map((s) => s.person),
    springs: setups.flatMap((s) => s.legs),
    settings: { ...STEADY, substeps: 100 },
  });
}

function signBracket(): WorldState {
  const length = 1.1;
  const y = 0;
  const setups = [60, 30, 15].map((degrees, i) => {
    const x = -2.4 + i * 1.75;
    const tip = pt(`tip${i}`, x + length, y, { mass: 0.05, color: SLATE, radius: 5 });
    const sign = body(`sign${i}`, rect(0.6, 0.4), x + length, y - 0.6, { mass: 2, color: [SKY, GREEN, PINK][i] });
    const hook = pin(`hook${i}`, x, y + length * Math.tan(degrees * DEG));
    const root = pin(`root${i}`, x, y);
    return {
      sign,
      particles: [hook, root, tip],
      bar: { ...rodBetween(root, tip), breakForce: 100 },
      wall: wall(`w${i}`, x - 0.06, y - 1, x - 0.06, y + 2.1),
      ropes: [
        rope(`stay${i}`, hook, tip, undefined, undefined, 100),
        rope(`hang${i}`, tip, sign, undefined, { x: 0, y: 0.2 }),
      ],
    };
  });
  return world({
    bodies: setups.map((s) => s.sign),
    particles: setups.flatMap((s) => s.particles),
    walls: setups.map((s) => s.wall),
    rods: setups.map((s) => s.bar),
    ropes: setups.flatMap((s) => s.ropes),
    settings: STILL,
  });
}

function slideOrTopple(): WorldState {
  const [width, floorY] = [3.2, -1.2];
  const pivot = { x: -1.6, y: floorY + 0.12 };
  const board = body('board', rect(width, 0.1), pivot.x + width / 2, pivot.y, { mass: 5, friction: 0.5, color: AMBER, restitution: 0 });
  const top = pivot.y + 0.05;
  return world({
    bodies: [
      floorBody(floorY - 0.14, 7, 0.8),
      board,
      body('tall', rect(0.2, 0.7), -0.5, top + 0.351, { friction: 0.5, color: PINK, restitution: 0 }),
      body('low', rect(0.6, 0.24), 0.9, top + 0.121, { friction: 0.5, color: SKY, restitution: 0 }),
    ],
    hinges: [
      hinge('axis', 'board', { x: -width / 2, y: 0 }, pivot, {
        motorEnabled: true,
        motorSpeed: 0.1,
        maxMotorTorque: 400,
        limitEnabled: true,
        limitLower: 0,
        limitUpper: 34 * DEG,
      }),
    ],
    walls: [wall('end', -2.5, floorY, -2.5, floorY + 0.5, 0, 0)],
    settings: { ...STEADY, substeps: 100 },
  });
}

function pushHeight(): WorldState {
  const lanes = [
    { id: 'low', y: 0.5, at: 0.2, color: SKY },
    { id: 'high', y: -1.4, at: 0.9, color: PINK },
  ];
  return world({
    bodies: lanes.flatMap(({ id, y, color }) => [
      fixed(`${id}_floor`, rect(5, 0.14), 0, y - 0.07, { friction: 0.3 }),
      body(id, rect(0.4, 1), -1.6, y + 0.501, { mass: 2, friction: 0.3, restitution: 0, color }),
    ]),
    walls: lanes.map(({ id, y }) => wall(`${id}_stop`, 2.4, y, 2.4, y + 1.2, 0, 0)),
    thrusters: lanes.map(({ id, at }) => ({
      id: `${id}_push`,
      targetKind: 'body' as const,
      targetId: id,
      localOffset: { x: -0.2, y: at - 0.5 },
      localAngle: 0,
      mode: 'constant' as const,
      force: 8,
      oscAmplitude: 0,
      oscFreq: 1,
      manualActive: false,
    })),
    settings: { ...STEADY, substeps: 100 },
  });
}

function lPlate(): WorldState {
  const [long, short, thick] = [1.3, 0.8, 0.18];
  // 角の外側を原点に、長い腕が下、短い腕が右へ伸びる
  const arm = { x: thick / 2, y: -long / 2 };
  const foot = { x: thick + (short - thick) / 2, y: -thick / 2 };
  const [mArm, mFoot] = [long * thick, (short - thick) * thick].map((area) => area * 8);
  const mix = (a: number, b: number) => (a * mArm + b * mFoot) / (mArm + mFoot);
  const center = { x: mix(arm.x, foot.x), y: mix(arm.y, foot.y) };
  const setups = [
    { id: 'corner', at: { x: thick / 2, y: -thick / 2 }, pivot: { x: -1.5, y: 1.5 }, tilt: 25 * DEG, color: SKY },
    { id: 'end', at: { x: thick / 2, y: -long + thick / 2 }, pivot: { x: 1.2, y: 1.5 }, tilt: 200 * DEG, color: PINK },
  ].map(({ id, at, pivot, tilt, color }) => {
    const place = (p: Vec2) => {
      const d = rotate({ x: p.x - at.x, y: p.y - at.y }, tilt);
      return { x: pivot.x + d.x, y: pivot.y + d.y };
    };
    const a = place(arm);
    const b = place(foot);
    const c = place(center);
    const armBody = body(`${id}_arm`, rect(thick, long), a.x, a.y, { angle: tilt, mass: mArm, color });
    const footBody = body(`${id}_foot`, rect(short - thick, thick), b.x, b.y, { angle: tilt, mass: mFoot, color });
    const dot = pt(`${id}_center`, c.x, c.y, { mass: 0.001, color: AMBER, radius: 4 });
    const bob = pt(`${id}_bob`, pivot.x, pivot.y - 1.9, { mass: 0.005, color: SLATE, radius: 5 });
    const holds = [
      { x: thick / 2, y: center.y + 0.2 },
      { x: thick / 2, y: center.y - 0.2 },
    ];
    return {
      bodies: [armBody, footBody],
      particles: [dot, bob],
      hinges: [
        hinge(`${id}_pivot`, armBody.id, toLocal(armBody, pivot), pivot, damped(0.25)),
        ...weld(`${id}_weld`, armBody, footBody, [place({ x: thick, y: 0 }), place({ x: thick, y: -thick })]),
      ],
      rods: holds.map(
        (h, i): Rod => ({
          id: `${id}_hold${i}`,
          aId: armBody.id,
          aLocal: toLocal(armBody, place(h)),
          bId: dot.id,
          length: Math.hypot(h.x - center.x, h.y - center.y),
        })
      ),
      ropes: [rope(`${id}_plumb`, armBody, bob, toLocal(armBody, pivot))],
    };
  });
  return world({
    bodies: setups.flatMap((s) => s.bodies),
    particles: setups.flatMap((s) => s.particles),
    hinges: setups.flatMap((s) => s.hinges),
    rods: setups.flatMap((s) => s.rods),
    ropes: setups.flatMap((s) => s.ropes),
    settings: STILL,
  });
}

function hungTriangle(): WorldState {
  const [width, height] = [0.8, 1];
  const corners: Vec2[] = [
    { x: -width / 3, y: -height / 3 },
    { x: (2 * width) / 3, y: -height / 3 },
    { x: -width / 3, y: (2 * height) / 3 },
  ];
  const setups = corners.map((corner, i) => {
    const pivot = { x: -1.8 + i * 1.8, y: 1.3 };
    // 重心が支点の真下に来る向きから、25° 傾けて始める
    const angle = 90 * DEG - Math.atan2(corner.y, corner.x) + 25 * DEG;
    const d = rotate(corner, angle);
    const plate = body(`plate${i}`, { kind: 'right-triangle', width, height }, pivot.x - d.x, pivot.y - d.y, {
      angle,
      color: [SKY, PINK, GREEN][i],
    });
    const bob = pt(`bob${i}`, pivot.x, pivot.y - 1.6, { mass: 0.005, color: SLATE, radius: 5 });
    return {
      plate,
      bob,
      joint: hinge(`pivot${i}`, plate.id, corner, pivot, damped(0.2)),
      plumb: rope(`plumb${i}`, plate, bob, corner),
      // 板に描いた、角と重心を結ぶ線
      lines: corners.map(
        (c, k): Rod => ({ id: `line${i}${k}`, aId: plate.id, aLocal: c, bId: plate.id, bLocal: CENTER, length: Math.hypot(c.x, c.y) })
      ),
    };
  });
  return world({
    bodies: setups.map((s) => s.plate),
    particles: setups.map((s) => s.bob),
    hinges: setups.map((s) => s.joint),
    ropes: setups.map((s) => s.plumb),
    rods: setups.flatMap((s) => s.lines),
    settings: STILL,
  });
}

function wheelStep(): WorldState {
  const r = 0.4;
  const setups = [
    { id: 'low', y: 0.7, step: 0.05, color: SKY },
    { id: 'high', y: -1.2, step: 0.1, color: PINK },
  ].map(({ id, y, step, color }) => {
    const edge = -0.8;
    const x = edge - Math.sqrt(r * r - (r - step) ** 2) - 0.001;
    const wheel = body(id, disc(r), x, y + r, { friction: 0.8, restitution: 0, color });
    const axle = pin(`${id}_axle`, 1.7, y + r);
    const weight = pt(`${id}_weight`, 1.7, y + r - 0.3, { mass: 0.75, color: AMBER, radius: 8 });
    return {
      bodies: [
        fixed(`${id}_floor`, rect(1.9, 0.12), edge - 0.95, y - 0.06, { friction: 0.8 }),
        fixed(`${id}_step`, rect(2, 0.12 + step), edge + 1, y - 0.06 + step / 2, { friction: 0.8 }),
        wheel,
      ],
      particles: [axle, weight],
      ground: wall(`${id}_ground`, 1.5, y - 0.5, 2.3, y - 0.5, 0, 1),
      pulley: {
        id: `${id}_pulley`,
        pulleyId: axle.id,
        aId: wheel.id,
        aLocal: CENTER,
        bId: weight.id,
        length: axle.x - x + 0.3,
      },
    };
  });
  return world({
    bodies: setups.flatMap((s) => s.bodies),
    particles: setups.flatMap((s) => s.particles),
    walls: setups.map((s) => s.ground),
    pulleys: setups.map((s) => s.pulley),
    settings: { ...STILL, particleRestitution: 0 },
  });
}

function cylinderString(): WorldState {
  const tilt = 30 * DEG;
  const [ux, uy] = [Math.cos(tilt), -Math.sin(tilt)];
  const [nx, ny] = [-uy, ux];
  const r = 0.32;
  const setups = [
    { id: 'rough', x: -2.6, mu: 0.35, color: SKY },
    { id: 'slick', x: 0.2, mu: 0.2, color: PINK },
  ].map(({ id, x, mu, color }) => {
    const top = { x, y: 0.9 };
    const at = (along: number, up: number) => ({ x: top.x + along * ux + up * nx, y: top.y + along * uy + up * ny });
    const c = at(1.1, r + 0.0005);
    const roller = body(id, disc(r), c.x, c.y, { mass: 2, friction: mu * mu, restitution: 0, color });
    const p = at(0.1, 2 * r);
    const hook = pin(`${id}_hook`, p.x, p.y);
    const end = at(2.6, 0);
    const foot = at(0.1, 0);
    return {
      roller,
      hook,
      walls: [
        wall(`${id}_slope`, top.x, top.y, end.x, end.y, 0, 1),
        wall(`${id}_post`, foot.x, foot.y, p.x, p.y, 0, 1),
        wall(`${id}_stop`, end.x, end.y, end.x, end.y + 0.7, 0, 0),
      ],
      string: rope(`${id}_string`, hook, roller, undefined, { x: r * nx, y: r * ny }),
    };
  });
  return world({
    bodies: setups.map((s) => s.roller),
    particles: setups.map((s) => s.hook),
    walls: setups.flatMap((s) => s.walls),
    ropes: setups.map((s) => s.string),
    settings: { ...STEADY, substeps: 100 },
  });
}

function ballOnWall(): WorldState {
  const r = 0.35;
  const top = 1.7;
  const setups = [0.12, 0.4, 1.4].map((length, i) => {
    const x = -2.1 + i * 1.7;
    const down = Math.sqrt((length + r) ** 2 - r * r);
    const ball = body(`ball${i}`, disc(r), x + r, top - down, { mass: 2, friction: 0, restitution: 0, color: [PINK, AMBER, SKY][i] });
    const hook = pin(`hook${i}`, x, top);
    const reach = r / (length + r);
    return {
      ball,
      hook,
      wall: wall(`w${i}`, x, top, x, -1.4, 0, 0),
      string: rope(`string${i}`, hook, ball, undefined, { x: -r * reach, y: (r * down) / (length + r) }, 40),
    };
  });
  return world({
    bodies: setups.map((s) => s.ball),
    particles: setups.map((s) => s.hook),
    walls: setups.map((s) => s.wall),
    ropes: setups.map((s) => s.string),
    settings: STILL,
  });
}

function threeLogs(): WorldState {
  const r = 0.4;
  const floorY = -1;
  const log = (id: string, x: number, y: number, color: string) =>
    body(id, disc(r), x, y, { mass: 2, friction: 0.1, restitution: 0, color });
  return world({
    bodies: [
      floorBody(floorY - 0.14, 7, 0.1),
      log('left', -r, floorY + r, SKY),
      log('right', r, floorY + r, SKY),
      log('top', 0, floorY + r + r * Math.sqrt(3), AMBER),
    ],
    walls: [
      wall('stop_l', -2 * r, floorY, -2 * r, floorY + 0.7, 0, 0),
      wall('stop_r', 2 * r, floorY, 2 * r, floorY + 0.7, 0, 0),
      wall('end_l', -2.5, floorY, -2.5, floorY + 0.6, 0, 0),
      wall('end_r', 2.5, floorY, 2.5, floorY + 0.6, 0, 0),
    ],
    events: ['stop_l', 'stop_r'].map((targetId) => ({
      id: `free_${targetId}`,
      trigger: { kind: 'time' as const, time: 2 },
      action: { kind: 'remove' as const, targetKind: 'wall' as const, targetId },
    })),
    settings: STILL,
  });
}

function blockOverhang(): WorldState {
  const [length, height, floorY] = [0.9, 0.18, -1.2];
  const count = 4;
  const stack = (id: string, edge: number, factor: number, colors: string[]): RigidBody[] => {
    const base = fixed(`${id}_base`, rect(0.9, 0.9), edge - 0.45, floorY + 0.45, { friction: 0.8 });
    const blocks: RigidBody[] = [];
    // 下から k 段目は、上から数えて n 段目。支えの端から L/(2n) だけはみ出す
    let support = edge;
    for (let k = 0; k < count; k++) {
      const n = count - k;
      const right = support + (factor * length) / (2 * n);
      blocks.push(
        body(`${id}${k}`, rect(length, height), right - length / 2, floorY + 0.9 + height * (k + 0.5), {
          friction: 0.8,
          restitution: 0,
          color: colors[k % 2],
        })
      );
      support = right;
    }
    return [base, ...blocks];
  };
  return world({
    bodies: [floorBody(floorY - 0.14, 7, 0.8), ...stack('steady', -1.1, 0.97, [SKY, GREEN]), ...stack('falling', 1.5, 1.06, [PINK, AMBER])],
    settings: STEADY,
  });
}

function couple(): WorldState {
  const [length, arm, force] = [1.7, 0.7, 0.05];
  const setups = [
    { id: 'ends', x: -1.3, at: [-arm / 2, arm / 2], color: SKY },
    { id: 'side', x: 1.3, at: [0, arm], color: PINK },
  ];
  return world({
    bodies: setups.map(({ id, x, color }) => body(id, rect(length, 0.12), x, 0.2, { color })),
    thrusters: setups.flatMap(({ id, at }) =>
      at.map((x, i) => ({
        id: `${id}_f${i}`,
        targetKind: 'body' as const,
        targetId: id,
        localOffset: { x, y: 0 },
        localAngle: (i ? 90 : -90) * DEG,
        mode: 'constant' as const,
        force,
        oscAmplitude: 0,
        oscFreq: 1,
        manualActive: false,
      }))
    ),
    settings: { gravityEnabled: false, maxTrailLength: 0 },
  });
}

function aFrame(): WorldState {
  const [length, thick, floorY] = [1.15, 0.08, -0.9];
  const setups = [
    { id: 'narrow', x: -1.3, half: 20 * DEG, color: SKY },
    { id: 'wide', x: 1.3, half: 45 * DEG, color: PINK },
  ].map(({ id, x, half, color }) => {
    const [sin, cos] = [Math.sin(half), Math.cos(half)];
    const y = floorY + (length / 2) * cos + (thick / 2) * sin;
    const plank = (side: 1 | -1) =>
      body(`${id}${side}`, rect(thick, length), x + side * (length / 2) * sin, y, {
        angle: side * half,
        mass: 2,
        friction: 0,
        restitution: 0,
        color,
      });
    const [left, right] = [plank(-1), plank(1)];
    const top = { x: 0, y: length / 2 };
    const foot = { x: 0, y: -length / 2 + 0.05 };
    return {
      bodies: [left, right],
      joint: hinge(`${id}_top`, left.id, top, top, {
        bodyBId: right.id,
        noCollide: true,
        limitEnabled: true,
        limitLower: 0,
        limitUpper: Math.PI,
      }),
      string: rope(`${id}_string`, left, right, foot, foot, 14),
    };
  });
  return world({
    bodies: [floorBody(floorY - 0.14, 7, 0), ...setups.flatMap((s) => s.bodies)],
    walls: [wall('end_l', -2.65, floorY, -2.65, floorY + 0.4, 0, 0), wall('end_r', 2.65, floorY, 2.65, floorY + 0.4, 0, 0)],
    hinges: setups.map((s) => s.joint),
    ropes: setups.map((s) => s.string),
    events: setups.map((s) => ({
      id: `cut_${s.string.id}`,
      trigger: { kind: 'time' as const, time: 4 },
      action: { kind: 'remove' as const, targetKind: 'rope' as const, targetId: s.string.id },
    })),
    settings: STEADY,
  });
}

function yajirobe(): WorldState {
  const pivot = { x: 0, y: 0.5 };
  const tilt = 25 * DEG;
  const height = 0.7;
  const at = (x: number, y: number) => {
    const d = rotate({ x, y }, tilt);
    return { x: pivot.x + d.x, y: pivot.y + d.y };
  };
  const c = at(0, height / 2);
  const post = body('post', rect(0.14, height), c.x, c.y, { angle: tilt, mass: 0.3, color: AMBER });
  const weights = [-1, 1].map((side) => {
    const p = at(side * 1.1, -0.55);
    return pt(`weight${side}`, p.x, p.y, { mass: 1, color: PINK, radius: 14 });
  });
  const head = at(0, height + 0.16);
  const face = body('head', disc(0.15), head.x, head.y, { angle: tilt, mass: 0.1, color: SKY });
  const arms = weights.flatMap((w, i) =>
    [0.05, 0.6].map((up, k): Rod => {
      const local = { x: 0, y: up - height / 2 };
      const from = localToWorld(post, local);
      return { id: `arm${i}${k}`, aId: 'post', aLocal: local, bId: w.id, length: Math.hypot(w.x - from.x, w.y - from.y) };
    })
  );
  return world({
    bodies: [
      post,
      face,
      // 先のとがった台
      fixed('stand', { kind: 'equilateral-triangle', size: 0.8 }, 0, pivot.y - 0.02 - (0.8 * Math.sqrt(3)) / 3),
    ],
    particles: weights,
    rods: arms,
    hinges: [
      hinge('tip', 'post', { x: 0, y: -height / 2 }, pivot, damped(0.12)),
      ...weld('neck', post, face, [at(-0.03, height), at(0.03, height)]),
    ],
    settings: STILL,
  });
}

function rolyPoly(): WorldState {
  const [r, floorY] = [0.55, -0.9];
  const angle = 110 * DEG;
  const disk = (id: string, x: number, color: string) =>
    body(id, disc(r), x, floorY + r, { angle, mass: 1, friction: 0.8, restitution: 0, color });
  const toy = disk('toy', -1.6, SKY);
  const local = { x: 0, y: -0.36 };
  const w = localToWorld(toy, local);
  return world({
    bodies: [
      floorBody(floorY - 0.14, 7, 0.8),
      toy,
      body('weight', disc(0.13), w.x, w.y, { mass: 3, color: AMBER }),
      disk('plain', 1.6, PINK),
    ],
    hinges: [hinge('hold', 'toy', local, CENTER, { bodyBId: 'weight', noCollide: true, restAngle: -angle, ...FIRM })],
    settings: { airDrag: 0.8, maxTrailLength: 0 },
  });
}

function pivotHeight(): WorldState {
  const bars = [0.12, 0, -0.12].map((up, i) => {
    const angle = 10 * DEG;
    const pivot = { x: -1.75 + i * 1.75, y: 0.4 };
    const d = rotate({ x: 0, y: up }, angle);
    const bar = body(`bar${i}`, rect(1.5, 0.32), pivot.x - d.x, pivot.y - d.y, { angle, color: [SKY, AMBER, PINK][i] });
    return { bar, joint: hinge(`axis${i}`, bar.id, { x: 0, y: up }, pivot, damped(0.15)) };
  });
  return world({ bodies: bars.map((b) => b.bar), hinges: bars.map((b) => b.joint), settings: STILL });
}

function mobile(): WorldState {
  const bodies: RigidBody[] = [];
  const particles: Particle[] = [pin('hook', 0, 2.3)];
  const ropes: Rope[] = [];
  const barMass = 0.1;
  const drop = 0.55;
  /** (x, y) から吊った棒。左は a の所におもり、右は b の所に次の段。つり合う質量を求めて、全体の質量を返す */
  const tiers = [
    { left: 1.1, right: 0.6 },
    { left: 0.45, right: 0.85 },
    { left: 0.7, right: 0.35 },
  ];
  // 下の段から順に、全体の質量を決める
  const totals = [0, 0, 0];
  const weights = [0, 0, 0];
  let below = 1;
  for (let i = 2; i >= 0; i--) {
    const { left, right } = tiers[i];
    // 棒の重心は、吊る点から (right − left)/2 だけ右にある
    weights[i] = (below * right + (barMass * (right - left)) / 2) / left;
    totals[i] = weights[i] + below + barMass;
    below = totals[i];
  }
  let top: { owner: RigidBody | Particle; local?: Vec2; x: number; y: number } = { owner: particles[0], x: 0, y: 2.3 };
  const colors = [SKY, PINK, AMBER, GREEN];
  tiers.forEach(({ left, right }, i) => {
    const y = top.y - drop;
    const shift = (right - left) / 2;
    const bar = body(`bar${i}`, rect(left + right + 0.08, 0.05), top.x + shift, y - 0.025, { mass: barMass, color: SLATE });
    bodies.push(bar);
    ropes.push(rope(`string${i}`, top.owner, bar, top.local, { x: -shift, y: 0.025 }));
    const hang = (id: string, local: Vec2, x: number, mass: number, color: string) => {
      const ball = pt(id, x, y - 0.05 - 0.5, { mass, color, radius: 11 * Math.sqrt(mass) });
      particles.push(ball);
      ropes.push(rope(`${id}_string`, bar, ball, local));
    };
    const end = { x: right - shift, y: -0.025 };
    hang(`ball${i}`, { x: -left - shift, y: -0.025 }, top.x - left, weights[i], colors[i]);
    if (i === 2) hang('last', end, top.x + right, 1, colors[3]);
    top = { owner: bar, local: end, x: top.x + right, y: y - 0.05 };
  });
  // そっと揺らす
  particles.forEach((p) => {
    if (!p.isFixed) p.vx = 0.25;
  });
  return world({ bodies, particles, ropes, settings: STILL });
}

function tippingCrane(): WorldState {
  const floorY = -1.5;
  const setups = [
    { id: 'near', x: -2.1, reach: 0.55, color: SKY },
    { id: 'far', x: 0.2, reach: 1.45, color: PINK },
  ].map(({ id, x, reach, color }) => {
    const node = (name: string, dx: number, up: number, opt: Partial<Particle> = {}) =>
      pt(`${id}_${name}`, x + dx, floorY + up, { mass: 0.05, color: SLATE, radius: 5, ...opt });
    // 右の足は動かない点、左の足は床に載っているだけ
    const toe = pin(`${id}_toe`, x + 0.4, floorY + 0.04);
    const heel = node('heel', -0.4, 0.04);
    const ballast = node('ballast', 0, 0.3, { mass: 3, radius: 20, color });
    const [mast, head, middle, tip] = [node('mast', 0, 2), node('head', 0, 2.5), node('middle', 0.55, 2), node('tip', 1.45, 2)];
    const load = body(`${id}_load`, rect(0.3, 0.3), x + reach, floorY + 1.1, { mass: 2, restitution: 0, friction: 0.8, color: AMBER });
    const bars = [
      [toe, heel], [toe, ballast], [heel, ballast], [toe, mast], [heel, mast], [toe, head], [heel, head],
      [mast, middle], [head, middle], [middle, tip], [head, tip],
    ];
    return {
      load,
      particles: [toe, heel, ballast, mast, head, middle, tip],
      rods: bars.map(([a, b]) => rodBetween(a, b)),
      cable: rope(`${id}_cable`, reach < 1 ? middle : tip, load, undefined, { x: 0, y: 0.15 }),
    };
  });
  return world({
    bodies: setups.map((s) => s.load),
    particles: setups.flatMap((s) => s.particles),
    rods: setups.flatMap((s) => s.rods),
    ropes: setups.map((s) => s.cable),
    walls: [wall('ground', -3, floorY, 3, floorY, 0, 0.8)],
    settings: { maxTrailLength: 0, particleRestitution: 0 },
  });
}

function trussBridge(): WorldState {
  const panel = 0.9;
  const height = 0.75;
  const y = 0.5;
  const node = (id: string, x: number, up: number) => pt(id, x, y + up, { mass: 0.2, color: SLATE, radius: 5 });
  const lower = [-2, -1, 0, 1, 2].map((i) => node(`low${i}`, i * panel, 0));
  const upper = [-1.5, -0.5, 0.5, 1.5].map((i) => node(`up${i}`, i * panel, height));
  lower[0] = pin(lower[0].id, lower[0].x, lower[0].y);
  const strong = (a: Particle, b: Particle): Rod => ({ ...rodBetween(a, b), breakForce: 95 });
  const rods = [
    ...lower.slice(1).map((p, i) => strong(lower[i], p)),
    ...upper.slice(1).map((p, i) => strong(upper[i], p)),
    ...upper.flatMap((p, i) => [strong(lower[i], p), strong(p, lower[i + 1])]),
  ];
  const middle = lower[2];
  const [first, second] = [
    body('first', rect(0.4, 0.3), 0, y - 0.65, { mass: 5, color: AMBER, restitution: 0 }),
    // 始めは止めておき、ひもが張った状態で放す
    body('second', rect(0.5, 0.4), 0, y - 1.25, { mass: 6, motionType: 'static', color: SKY, restitution: 0 }),
  ];
  const roller = lower[4];
  return world({
    particles: [...lower, ...upper],
    bodies: [first, second, floorBody(-2.1)],
    rods,
    ropes: [rope('cable1', middle, first, undefined, { x: 0, y: 0.15 }), rope('cable2', first, second, { x: 0, y: -0.15 }, { x: 0, y: 0.2 })],
    // 右の端は、横にだけ動ける
    sliders: [
      {
        id: 'roller',
        targetId: roller.id,
        x: roller.x,
        y: roller.y,
        angle: 0,
        limitEnabled: true,
        minOffset: -0.25,
        maxOffset: 0.25,
        lockRotation: false,
        restAngle: 0,
      },
    ],
    events: [{ id: 'load', trigger: { kind: 'time', time: 3 }, action: { kind: 'release', targetId: 'second' } }],
    settings: { gravityY: G0, maxTrailLength: 0 },
  });
}
