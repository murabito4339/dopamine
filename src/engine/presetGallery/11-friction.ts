import {
  AMBER,
  body,
  CENTER,
  COLORS,
  DEG,
  definePresets,
  GREEN,
  hinge,
  INKS,
  PALE,
  PINK,
  SKY,
  SLATE,
  wall,
  world,
} from '../presetKit';
import type { RigidBody, Thruster, WallLine, WorldState } from '../types';

export default definePresets({
  field: '力学',
  category: '摩擦と斜面',
  presets: [
    {
      id: 'fric-tilting-board',
      name: 'ゆっくり傾く板と滑り出す角度',
      description: '板を 1 秒に 4° ずつ傾けます。摩擦係数 0.2 の緑は約 11°、0.4 のピンクは約 22°、0.6 の青は約 31° で滑り出します。重力の坂に沿った成分が摩擦力の限界を超える角度で、tanθ = μ になっています。角度は、板を選ぶと読めます。',
      build: tiltingBoard,
    },
    {
      id: 'fric-up-and-down',
      name: '粗い坂を上って下る',
      description: '上のなめらかな坂では、4.5 m/s で打ち出した箱が同じ速さで戻ってきます。下の粗い坂では、上りは重力と摩擦が同じ向きなので早く止まり、下りは逆向きなのでゆっくり加速します。戻ったときの速さは約 2.5 m/s です。',
      build: upAndDown,
    },
    {
      id: 'fric-braking-distance',
      name: 'ブレーキの距離は速さの 2 乗',
      description: '同じ床を、1.5・3・4.5 m/s で滑り始めた箱が止まるまでの距離です。速さが 2 倍・3 倍だと、距離は 4 倍・9 倍になります。止める摩擦力は同じなのに、奪うべき運動エネルギーが速さの 2 乗で増えるためです。灰色の印は、箱の右端が止まる位置です。',
      build: brakingDistance,
    },
    {
      id: 'fric-pull-lower',
      name: '下の板を引くと上の箱は',
      description: '2 kg の板に 1 kg の箱を載せ、板を右へ引きます。摩擦が箱に与えられる加速度は、μg = 2.9 m/s² までです。上の 6 N では一緒に 2 m/s² で進みますが、下の 15 N では板が速くなり過ぎて、箱は後ろへ滑り落ちます。',
      build: pullLower,
    },
    {
      id: 'fric-pull-upper',
      name: '上の箱を引くと下の板は',
      description: '今度は、板に載せた 1 kg の箱を右へ引きます。上の 4 N では、2 kg の板も一緒に動きます。中の 12 N と下の 20 N では箱だけが先へ滑ります。このとき板を動かす摩擦力はどちらも 4.9 N なので、強く引いても、箱が載っているあいだの板の加速度は 2.5 m/s² のままです。',
      build: pullUpper,
    },
    {
      id: 'fric-conveyor',
      name: 'ベルトコンベアに置いた荷物',
      description: '回るローラーの上に荷物を静かに置きます。始めは滑りながら摩擦力で加速し、ローラーのふちと同じ 1.5 m/s になると、摩擦力が 0 になって等速で運ばれます。摩擦係数 0.2 の青は約 0.8 秒、0.06 のピンクは約 2.6 秒かかります。',
      build: conveyor,
    },
    {
      id: 'fric-tied-boxes',
      name: '坂の上の、摩擦の違う 2 つの箱',
      description: '摩擦の大きい青と小さいピンクを糸でつなぎ、20° の坂を滑らせます。上の坂のように青を後ろにすると、速く下りたいピンクが糸を張って、同じ加速度で下ります。下の坂のようにピンクを後ろにすると、糸はたるみ、ピンクが追いついて青を押します。',
      build: tiedBoxes,
    },
    {
      id: 'fric-tablecloth',
      name: 'テーブルクロス引き',
      description: '上は布を 6 m/s で、下は 0.6 m/s で引き抜きます。物を動かす摩擦力の大きさは、布の速さによりません。速く引けば力の働く時間が短いので、物は少しずれるだけでテーブルに残ります。ゆっくり引くと、布と一緒に運ばれて、テーブルの外へ出てしまいます。',
      build: tablecloth,
    },
    {
      id: 'fric-daruma',
      name: 'だるま落とし',
      description: '黄色の槌を、下から 2 段目の積み木へ当てます。右のように速く打つと、摩擦の働く時間が短いので、上の積み木はほぼ真下に落ちて残ります。左のようにゆっくり打つと、上の積み木も一緒に押されます。',
      build: daruma,
    },
    {
      id: 'fric-pull-book',
      name: '重ねた本から 1 冊を引き抜く',
      description: '重ねた本のうち、左から順に、上から 1・2・3 冊目の色の付いた本を 10 N で引きます (上に載った本は、右の灰色の板で止めています)。本の上下の面に摩擦がかかり、下の本ほど強く押し付けられるので、必要な力は 2.9・8.8・14.7 N です。1・2 冊目は抜けて棚から落ちますが、3 冊目は抜けません。',
      camera: { x: 0.2, y: -0.2, pixelsPerMeter: 95, minWidth: 5.8 },
      build: pullBook,
    },
    {
      id: 'fric-two-fingers',
      name: '指を寄せると棒の重心で出会う',
      description: '棒を支える 2 本の指を、同じ速さで寄せます。始めは、重心から遠くて軽い力しか受けない左の指だけが滑ります。重心から同じ距離になると左右とも滑り、4 秒後に指が出会う所は、必ず棒の重心 (棒の真ん中) の下です。',
      build: twoFingers,
    },
    {
      id: 'fric-wheel-spin',
      name: 'タイヤが滑ると進まない',
      description: '同じ車のタイヤを、上から 0.6・2.5・5 N·m の力で回します。いちばん上は滑らずに進みます。下の 2 台はタイヤが空回りし、押す力が摩擦力の限界 μN で頭打ちになるので、回す力が 2 倍違っても、同じ加速度で並んで進みます。',
      build: wheelSpin,
    },
  ],
});

/** 剛体は、面にこれだけ沈んだ所で落ち着く (m)。始めから沈めておく */
const SINK = 0.0014;

const push = (id: string, targetId: string, force: number, angle = 0): Thruster => ({
  id,
  targetKind: 'body',
  targetId,
  localOffset: CENTER,
  localAngle: angle,
  mode: 'constant',
  force,
  oscAmplitude: 0,
  oscFreq: 1,
  manualActive: false,
});

/** 面の摩擦を 1 にして、箱の摩擦を μ² にすると、組み合わせた値が μ になる */
const rect = (
  id: string,
  width: number,
  height: number,
  x: number,
  y: number,
  mu: number,
  opt: Partial<RigidBody> = {}
) => body(id, { kind: 'rect', width, height }, x, y, { friction: mu * mu, restitution: 0, ...opt });

function tiltingBoard(): WorldState {
  const y = 0.3;
  const [size, thick] = [0.32, 0.1];
  return world({
    bodies: [
      rect('board', 3.4, thick, 0, y, 1, {
        motionType: 'kinematic',
        color: INKS.steel,
        kinematic: { vx: 0, vy: 0, omega: -4 * DEG, ampX: 0, ampY: 0, freq: 1 },
      }),
      ...[
        { x: -1.1, mu: 0.6, color: SKY },
        { x: -0.1, mu: 0.4, color: PINK },
        { x: 0.9, mu: 0.2, color: GREEN },
      ].map(({ x, mu, color }, i) =>
        rect(`box${i}`, size, size, x, y + (thick + size) / 2 - SINK, mu, { mass: 0.5, color })
      ),
    ],
    walls: [wall('floor', -2.5, -1.8, 2.5, -1.8, 0, 1), wall('stop', 2.5, -1.8, 2.5, -0.6, 0, 0)],
    settings: { maxTrailLength: 0 },
  });
}

/** 右下がり (angle > 0) か右上がり (angle < 0) の坂の上で、始点から s 進んだ所に置く */
const onSlope = (x: number, y: number, angle: number, s: number, lift: number) => ({
  x: x + s * Math.cos(angle) + lift * Math.sin(angle),
  y: y - s * Math.sin(angle) + lift * Math.cos(angle),
});

function upAndDown(): WorldState {
  const tilt = -30 * DEG;
  const [w, h] = [0.36, 0.24];
  const length = 2.75;
  const rows = [
    { y: 0.7, mu: 0, color: SKY },
    { y: -1.6, mu: 0.3, color: PINK },
  ];
  const x = -1.3;
  const walls: WallLine[] = [];
  const bodies = rows.map(({ y, mu, color }, i) => {
    const end = onSlope(x, y, tilt, length, 0);
    const stop = onSlope(x, y, tilt, 0, 0.35);
    walls.push(wall(`slope${i}`, x, y, end.x, end.y, 0, 1), wall(`stop${i}`, x, y, stop.x, stop.y, 0, 0));
    const p = onSlope(x, y, tilt, w / 2 + 0.01, h / 2 - SINK);
    return rect(`box${i}`, w, h, p.x, p.y, mu, {
      angle: -tilt,
      vx: 4.5 * Math.cos(tilt),
      vy: -4.5 * Math.sin(tilt),
      color,
    });
  });
  return world({ bodies, walls, settings: { maxTrailLength: 0 } });
}

function brakingDistance(): WorldState {
  const mu = 0.25;
  const [w, h] = [0.36, 0.26];
  const x = -2.2;
  const rows = [1.4, 0.1, -1.2];
  const speeds = [1.5, 3, 4.5];
  return world({
    bodies: rows.map((y, i) =>
      rect(`box${i}`, w, h, x, y + h / 2 - SINK, mu, { vx: speeds[i], color: COLORS[i] })
    ),
    walls: rows.flatMap((y, i) => {
      const front = x + w / 2;
      const end = front + speeds[i] ** 2 / (2 * mu * 9.8);
      return [
        wall(`floor${i}`, -2.5, y, 2.5, y, 0, 1),
        wall(`from${i}`, front, y - 0.03, front, y - 0.25, 0, 0),
        wall(`to${i}`, end, y - 0.03, end, y - 0.25, 0, 0),
      ];
    }),
    settings: { maxTrailLength: 0 },
  });
}

/** 板に箱を載せた組を、縦に並べる */
function boardsWithBoxes(
  forces: number[],
  rows: number[],
  { target, mu, startX, boxX }: { target: 'board' | 'box'; mu: number; startX: number; boxX: number }
): WorldState {
  const [w, h] = [1.5, 0.16];
  const [bw, bh] = [0.36, 0.26];
  return world({
    bodies: rows.flatMap((y, i) => [
      rect(`board${i}`, w, h, startX, y + h / 2 - SINK, 1, { mass: 2, color: AMBER }),
      rect(`box${i}`, bw, bh, startX + boxX, y + h + bh / 2 - 2 * SINK, mu, { color: COLORS[i] }),
    ]),
    thrusters: forces.map((force, i) => push(`pull${i}`, `${target}${i}`, force)),
    walls: rows.flatMap((y, i) => [
      wall(`floor${i}`, -2.7, y, 2.7, y, 0, 0),
      wall(`stop${i}`, 2.7, y, 2.7, y + 0.6, 0, 0),
    ]),
    settings: { maxTrailLength: 0 },
  });
}

function pullLower(): WorldState {
  return boardsWithBoxes([6, 15], [0.6, -1], { target: 'board', mu: 0.3, startX: -1.8, boxX: 0 });
}

function pullUpper(): WorldState {
  return boardsWithBoxes([4, 12, 20], [1.4, 0, -1.4], { target: 'box', mu: 0.5, startX: -1.8, boxX: -0.5 });
}

function conveyor(): WorldState {
  const [speed, r, gap] = [1.5, 0.17, 0.46];
  const rows = [0.8, -0.9];
  const count = 10;
  const first = -(gap * (count - 1)) / 2;
  const [w, h] = [1, 0.34];
  return world({
    bodies: rows.flatMap((y, row) => [
      ...Array.from({ length: count }, (_, i) =>
        body(`roller${row}_${i}`, { kind: 'circle', radius: r }, first + i * gap, y - r, {
          motionType: 'kinematic',
          friction: 1,
          restitution: 0,
          color: SLATE,
          kinematic: { vx: 0, vy: 0, omega: -speed / r, ampX: 0, ampY: 0, freq: 1 },
        })
      ),
      rect(`box${row}`, w, h, first + 0.45, y + h / 2 - SINK, [0.2, 0.06][row], { color: COLORS[row] }),
    ]),
    walls: rows.map((y, i) => wall(`stop${i}`, 2.35, y - 0.1, 2.35, y + 0.6, 0, 0)),
    settings: { maxTrailLength: 0 },
  });
}

function tiedBoxes(): WorldState {
  const tilt = 20 * DEG;
  const [w, h] = [0.36, 0.24];
  const length = 4.4;
  const x = -2;
  const tops = [2.1, -0.2];
  const rough = { mu: 0.3, color: SKY };
  const smooth = { mu: 0.05, color: PINK };
  const pairs = [
    [rough, smooth],
    [smooth, rough],
  ];
  const gap = 0.45;
  return world({
    bodies: pairs.flatMap((pair, row) =>
      pair.map(({ mu, color }, i) => {
        const p = onSlope(x, tops[row], tilt, 0.3 + i * (w + gap), h / 2 - SINK);
        return rect(`box${row}_${i}`, w, h, p.x, p.y, mu, { angle: -tilt, color });
      })
    ),
    ropes: pairs.map((_, row) => ({
      id: `string${row}`,
      aId: `box${row}_0`,
      aLocal: { x: w / 2, y: 0 },
      bId: `box${row}_1`,
      bLocal: { x: -w / 2, y: 0 },
      length: gap,
    })),
    walls: tops.flatMap((y, row) => {
      const end = onSlope(x, y, tilt, length, 0);
      const stop = onSlope(x, y, tilt, length, 0.35);
      return [
        wall(`slope${row}`, x, y, end.x, end.y, 0, 1),
        wall(`stop${row}`, end.x, end.y, stop.x, stop.y, 0, 0),
      ];
    }),
    settings: { maxTrailLength: 0 },
  });
}

function tablecloth(): WorldState {
  const rows = [1, -0.6];
  const speeds = [6, 0.6];
  const [length, thick] = [1.7, 0.024];
  const mu = 0.3;
  const x = -1.2;
  const objects = [
    { dx: -0.45, width: 0.24, height: 0.4, color: SKY },
    { dx: 0, width: 0.4, height: 0.2, color: PINK },
    { dx: 0.45, width: 0.26, height: 0.28, color: GREEN },
  ];
  return world({
    bodies: rows.flatMap((y, row) => [
      rect(`cloth${row}`, length, thick, x, y + thick / 2 - SINK, 1, {
        motionType: 'kinematic',
        color: AMBER,
        kinematic: { vx: speeds[row], vy: 0, omega: 0, ampX: 0, ampY: 0, freq: 1 },
      }),
      ...objects.map(({ dx, width, height, color }, i) =>
        rect(`thing${row}_${i}`, width, height, x + dx, y + thick + height / 2 - 2 * SINK, mu, { mass: 0.5, color })
      ),
    ]),
    walls: [
      ...rows.map((y, i) => wall(`table${i}`, -2.4, y, 1.1, y, 0, 1)),
      wall('floor', 1.1, -2, 2.6, -2, 0, 1),
      wall('side1', 1.1, -2, 1.1, rows[1], 0, 1),
      wall('side2', 2.6, -2, 2.6, rows[1] - 0.05, 0, 1),
      wall('catch', 2.6, rows[1] + 0.05, 2.6, rows[1] + 0.7, 0, 0),
    ],
    settings: { maxTrailLength: 0 },
  });
}

function daruma(): WorldState {
  const floor = -1.4;
  const [w, h] = [0.5, 0.22];
  const mu = 0.3;
  const colors = [PALE, SKY, PINK, GREEN, INKS.purple];
  const columns = [-1.4, 0.9];
  const y = floor + h * 1.5 - 2 * SINK;
  const hammer = (c: number, opt: Partial<RigidBody>) =>
    rect(`hammer${c}`, 0.4, 0.14, columns[c] - w / 2 - 0.2 - (c ? 0.35 : 0.005), y, 0, { color: AMBER, ...opt });
  return world({
    bodies: [
      ...columns.flatMap((x, c) =>
        colors.map((color, i) =>
          rect(`block${c}_${i}`, w, h, x, floor + h / 2 + i * h - (i + 1) * SINK, mu, {
            motionType: i === 0 ? 'static' : 'dynamic',
            friction: mu,
            color,
          })
        )
      ),
      // 左は、ゆっくり押して戻る槌
      hammer(0, {
        motionType: 'kinematic',
        kinematic: { vx: 0, vy: 0, omega: 0, ampX: 0.52, ampY: 0, freq: 0.1 },
      }),
      // 右は、積み木と同じ重さの槌。当たると止まり、勢いを積み木へ渡す
      hammer(1, { vx: 9, restitution: 1 }),
    ],
    sliders: [
      {
        id: 'groove',
        targetId: 'hammer1',
        targetLocal: CENTER,
        x: columns[1] - w / 2 - 0.2,
        y,
        angle: 0,
        limitEnabled: true,
        minOffset: -0.6,
        maxOffset: 0.002,
        lockRotation: true,
        restAngle: 0,
      },
    ],
    walls: [
      wall('floor', -2.6, floor, 2.6, floor, 0, mu),
      wall('stop', 2.6, floor, 2.6, floor + 1, 0, 1),
    ],
    settings: { substeps: 60, maxTrailLength: 0 },
  });
}

function pullBook(): WorldState {
  const [shelf, floor] = [0.3, -1.6];
  const [w, h] = [0.72, 0.16];
  const mu = 0.3;
  const count = 4;
  const pitch = 1.9;
  const yOf = (level: number) => shelf + h * (count - level + 0.5) - SINK * (count - level + 1);
  const columns = [1, 2, 3];
  const xOf = (c: number) => -2.05 + c * pitch;
  return world({
    bodies: columns.flatMap((pulled, c) =>
      Array.from({ length: count }, (_, i) =>
        rect(`book${c}_${i + 1}`, w, h, xOf(c), yOf(i + 1), mu, {
          // 引く本より下の本は、動かないので固定しておく
          motionType: i + 1 > pulled ? 'static' : 'dynamic',
          friction: mu,
          color: i + 1 === pulled ? COLORS[c] : PALE,
        })
      )
    ),
    thrusters: columns.map((pulled, c) => push(`pull${c}`, `book${c}_${pulled}`, 10)),
    walls: columns.flatMap((pulled, c) => {
      const x = xOf(c) + w / 2 + 0.004;
      const left = xOf(c) - w / 2 - 0.1;
      const upper = yOf(pulled) + h / 2 + 0.03;
      return [
        wall(`shelf${c}`, left, shelf, x, shelf, 0, mu),
        wall(`side${c}`, x, shelf, x, floor, 0, mu),
        wall(`pit${c}`, x, floor, x + pitch - w - 0.108, floor, 0, mu),
        wall(`back${c}`, x + pitch - w - 0.108, floor, x + pitch - w - 0.108, shelf, 0, 0),
        ...(pulled > 1 ? [wall(`hold${c}`, x, upper, x, shelf + h * count, 0, 0)] : []),
      ];
    }),
    settings: { substeps: 40, maxTrailLength: 0 },
  });
}

function twoFingers(): WorldState {
  const y = 0;
  const r = 0.09;
  const [left, right] = [-1.35, 0.65];
  const travel = (right - left) / 2 - r - 0.02;
  const finger = (id: string, x: number, direction: 1 | -1, color: string) =>
    body(id, { kind: 'circle', radius: r }, x, y - r, {
      motionType: 'kinematic',
      friction: 1,
      restitution: 0,
      color,
      // 4 秒かけて寄り、また 4 秒かけて離れる
      kinematic: { vx: 0, vy: 0, omega: 0, ampX: direction * travel, ampY: 0, freq: 1 / 16 },
    });
  return world({
    bodies: [
      finger('left', left, 1, SKY),
      finger('right', right, -1, PINK),
      rect('rod', 3, 0.12, 0, y + 0.06 - SINK, 0.3, { color: AMBER }),
    ],
    walls: [wall('floor', -2.4, -1.4, 2.4, -1.4, 0, 1)],
    settings: { maxTrailLength: 0 },
  });
}

function wheelSpin(): WorldState {
  const rows = [1.3, 0, -1.3];
  const torques = [0.6, 2.5, 5];
  const r = 0.17;
  const x = -2;
  const wheels = [-0.28, 0.28];
  return world({
    bodies: rows.flatMap((y, i) => [
      rect(`car${i}`, 0.9, 0.2, x, y + r + 0.08, 0, { mass: 4, color: COLORS[i] }),
      ...wheels.map((dx, k) =>
        body(`wheel${i}_${k}`, { kind: 'circle', radius: r }, x + dx, y + r - SINK, {
          mass: 0.5,
          friction: 0.09,
          restitution: 0,
          color: SLATE,
        })
      ),
    ]),
    hinges: rows.flatMap((_, i) =>
      wheels.map((dx, k) =>
        hinge(`axle${i}_${k}`, `car${i}`, { x: dx, y: -0.08 - SINK }, CENTER, {
          bodyBId: `wheel${i}_${k}`,
          noCollide: true,
          motorEnabled: true,
          motorSpeed: -80,
          maxMotorTorque: torques[i],
        })
      )
    ),
    walls: rows.flatMap((y, i) => [
      wall(`road${i}`, -2.7, y, 2.7, y, 0, 1),
      wall(`stop${i}`, 2.7, y, 2.7, y + 0.6, 0, 0),
    ]),
    settings: { maxTrailLength: 0 },
  });
}
