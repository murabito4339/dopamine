import { snapToGrid, type PartOf } from '../networks';
import {
  AMBER,
  boxWalls,
  definePresets,
  INKS,
  part,
  pt,
  rodBetween,
  seededRandom,
  SKY,
  PINK,
  wires,
  world,
} from '../presetKit';
import type { CircuitPart, PartKind, Slider, WorldEvent, WorldState } from '../types';
type Point = [x: number, y: number];
type Element = (from: Point, to: Point) => CircuitPart;

/** 列や行に並べる部品。電源は、列では上、行では左が正極になる */
const el =
  <K extends PartKind>(id: string, kind: K, values: Partial<PartOf<K>> = {}): Element =>
  (from, to) =>
    kind === 'battery' || kind === 'ac' ? part(id, kind, to, from, values) : part(id, kind, from, to, values);

const line = (from: Point, to: Point, elements: Element[]): CircuitPart[] => {
  // 端は 0.2 m の方眼にそろえる
  const at = (i: number): Point => {
    const { x, y } = snapToGrid({
      x: from[0] + ((to[0] - from[0]) * i) / elements.length,
      y: from[1] + ((to[1] - from[1]) * i) / elements.length,
    });
    return [x, y];
  };
  return elements.map((make, i) => make(at(i), at(i + 1)));
};
/** 上から下へ並べる */
const column = (x: number, top: number, bottom: number, ...elements: Element[]) =>
  line([x, top], [x, bottom], elements);
/** 左から右へ並べる */
const row = (y: number, left: number, right: number, ...elements: Element[]) =>
  line([left, y], [right, y], elements);

const switchAt = (time: number, circuitId: string, closed: boolean): WorldEvent => ({
  id: `${circuitId}_${closed ? 'on' : 'off'}_${time}`,
  trigger: { kind: 'time', time },
  action: { kind: 'switch', circuitId, closed },
});

/** 回路だけの世界 */
const network = (circuitParts: CircuitPart[], events: WorldEvent[] = []): WorldState =>
  world({ circuitParts, events, settings: { gravityEnabled: false } });
const CAMERA = { x: 0.3, y: 0.2, pixelsPerMeter: 80, minWidth: 6.4 };

export default definePresets({
  field: '電磁気学',
  category: '大学の電磁気',
  presets: [
    {
      id: 'uni-dipole-force',
      name: '双極子どうしの力の向き',
      description:
        '正負の電荷を棒でつないだ双極子を 2 つずつ、向きを変えずに横へだけ動けるように置きました。左上の縦に並ぶ同じ向きの組と、右下の横に並ぶ逆向きの組は反発します。右上の縦の逆向きの組と、左下の横に並ぶ同じ向きの組は引き合います。近くにある電荷どうしの符号で決まります。',
      camera: { x: 0, y: 0, pixelsPerMeter: 100, minWidth: 5.4 },
      build: dipolePairs,
    },
    {
      id: 'uni-three-charge-chaos',
      name: '3 個の電荷のカオス',
      description:
        '左右の箱に、3 個の電荷を鏡に映したように置きました。違いは、右の黄色の電荷の位置を 1 mm ずらしたことだけです。始めは左右が対称に動きますが、近づいて曲がるたびにずれが大きくなり、やがてまったく違う動きになります。',
      camera: { x: 0, y: 0, pixelsPerMeter: 115, minWidth: 5.2 },
      build: threeCharges,
    },
    {
      id: 'uni-reciprocity',
      name: '電源と電流計の相反定理',
      description:
        '上と下は、同じコイル・コンデンサー・抵抗の回路で、交流電源と電流計の位置だけを入れ替えました。左右で部品が違うのに、A1 と A2 の読みは、始めの落ち着かない間も含めて、いつも同じになります。',
      camera: { ...CAMERA, pixelsPerMeter: 78 },
      build: () =>
        network(
          [1, 2].flatMap((n) => {
            const top = 1.8 - (n - 1) * 2.4;
            const bottom = top - 1.4;
            const source = el(`G${n}`, 'ac', { amplitude: 6, frequency: 0.5 });
            // 上では下向き、下では電源の正極が上を向くように、電流計の向きもそろえる
            const meter = el(`A${n}`, 'ammeter');
            return [
              ...column(-1.8, top, bottom, n === 1 ? source : meter),
              ...row(top, -1.8, 0.2, el(`L${n}`, 'inductor', { inductance: 1 })),
              ...column(0.2, top, bottom, el(`C${n}`, 'capacitor', { capacitance: 0.2 })),
              ...row(top, 0.2, 2.2, el(`R${n}`, 'resistor', { resistance: 2 })),
              ...column(2.2, top, bottom, n === 1 ? meter : source),
              ...wires(`v${n}`, [-1.8, bottom], [2.2, bottom]),
            ];
          })
        ),
    },
    {
      id: 'uni-displacement-current',
      name: '変位電流でつながる回路',
      description:
        '1 秒でスイッチを閉じると、C1 の極板の間を電荷は通れないのに、両側の A1 と A2 はいつも同じ値を示し、同じように減っていきます。一方の極板に入る分だけ、もう一方から出ていくためです。マクスウェルは、極板の間の電場の変化も電流（変位電流）とみなして、電流がつながっていると考えました。',
      camera: CAMERA,
      build: () =>
        network(
          [
            ...column(-2, 1.2, -1, el('E1', 'battery', { voltage: 6 })),
            ...row(1.2, -2, 2, el('S1', 'switch', { closed: false }), el('A1', 'ammeter'), el('C1', 'capacitor', { capacitance: 1 }), el('A2', 'ammeter')),
            ...column(2, 1.2, -1, el('R1', 'resistor', { resistance: 3 })),
            ...wires('v', [-2, -1], [2, -1]),
          ],
          [switchAt(1, 'S1', true)]
        ),
    },
    {
      id: 'uni-minimum-heat',
      name: '最小の発熱になる電流の分かれ方',
      description:
        '合わせて 4 A が、1 Ω と 3 Ω に分かれます。左では自然に 3 A と 1 A に分かれ、発熱は 3²×1 + 1²×3 = 12 W です。右では、枝に入れた 4 V の電池で、無理に 2 A ずつにしました。発熱は 2²×1 + 2²×3 = 16 W に増えます。キルヒホッフの法則で決まる分かれ方が、発熱の最も小さい分かれ方です。',
      camera: { x: 0.3, y: 0.2, pixelsPerMeter: 76, minWidth: 7.8 },
      build: () =>
        network(
          [1, 2].flatMap((n) => {
            const x = n === 1 ? -3 : 0.6;
            const [r, a] = [3 * n - 2, 2 * n - 1];
            return [
              ...column(x, 1.6, -1.2, el(`E${n}`, 'battery', { voltage: n === 1 ? 15 : 14 }), el(`R${r}`, 'resistor', { resistance: 3 })),
              ...column(x + 1.2, 1.6, -1.2, el(`A${a}`, 'ammeter'), el(`R${r + 1}`, 'resistor', { resistance: 1 })),
              ...column(x + 2.4, 1.6, -1.2, el(`A${a + 1}`, 'ammeter'), el(`R${r + 2}`, 'resistor', { resistance: 3 }),
                ...(n === 1 ? [] : [(from: [number, number], to: [number, number]) => part('E3', 'battery', from, to, { voltage: 4 })])),
              ...wires(`w${n}`, [x, 1.6], [x + 2.4, 1.6]),
              ...wires(`v${n}`, [x, -1.2], [x + 2.4, -1.2]),
            ];
          })
        ),
    },
    {
      id: 'uni-laplace-grid',
      name: '格子状の抵抗と電位の分布',
      description:
        '1 Ω の抵抗の格子です。上の辺は 8 V、左右と下の辺は 0 V に保っています。中央の点では、A1 で入る電流と、A2・A3・A4 で出る電流が等しくなります。抵抗がどれも同じなので、中央の電位は、隣の 4 点の電位の平均になっています。どの点でも成り立ち、電荷のない所の電位が従うラプラス方程式を、粗くしたものです。',
      camera: { x: 0.1, y: 0, pixelsPerMeter: 115, minWidth: 5.8 },
      build: laplaceGrid,
    },
    {
      id: 'uni-percolation',
      name: 'パーコレーション',
      description:
        '格子の線のうち、左から 30%・45%・60% だけに導線をつなぎました。左の 2 つでは、導線が増えてもかたまりどうしが離れていて、電流は流れません。右では上の辺から下の辺まで道がつながり、電球がつきます。約 50% を境に、急に電気を通すようになります。',
      camera: { x: 0, y: 0.2, pixelsPerMeter: 72, minWidth: 8.4 },
      build: percolation,
    },
  ],
});

/** 横にだけ、決めた範囲で動ける案内 */
const railOf = (id: string, x: number, y: number, minOffset: number, maxOffset: number): Slider => ({
  id: `rail_${id}`,
  targetId: id,
  x,
  y,
  angle: 0,
  limitEnabled: true,
  minOffset,
  maxOffset,
  lockRotation: false,
  restAngle: 0,
});

function dipolePairs(): WorldState {
  const half = 0.14;
  /** 1 つ目と 2 つ目の双極子の、負から正への向き */
  const cells: { x: number; y: number; first: [number, number]; second: [number, number]; gap: number }[] = [
    { x: -1.4, y: 1, first: [0, 1], second: [0, 1], gap: 0.4 },
    { x: 1.4, y: 1, first: [0, 1], second: [0, -1], gap: 0.9 },
    { x: -1.4, y: -1, first: [1, 0], second: [1, 0], gap: 1 },
    { x: 1.4, y: -1, first: [1, 0], second: [-1, 0], gap: 0.6 },
  ];
  const dipoles = cells.flatMap(({ x, y, first, second, gap }, c) =>
    [first, second].map(([ux, uy], k) => {
      const cx = x + (k - 0.5) * gap;
      return [1, -1].map((sign) =>
        pt(`d${c}${k}${sign > 0 ? 'p' : 'm'}`, cx + sign * half * ux, y + sign * half * uy, {
          mass: 0.5,
          charge: sign,
          color: sign > 0 ? INKS.positive : INKS.negative,
          radius: 9,
        })
      );
    })
  );
  const particles = dipoles.flat();
  return world({
    particles,
    rods: dipoles.map(([a, b]) => rodBetween(a, b)),
    // 引き合う組は、触れる手前で止める
    sliders: dipoles.flatMap((pair, i) => {
      const { gap } = cells[Math.floor(i / 2)];
      const inward = (gap - (i >= 4 && i < 6 ? 0.5 : 0.3)) / 2;
      return pair.map((p) =>
        i % 2 === 0 ? railOf(p.id, p.x, p.y, -0.75, inward) : railOf(p.id, p.x, p.y, -inward, 0.75)
      );
    }),
    settings: {
      gravityEnabled: false,
      coulombK: 0.15,
      airDrag: 0.4,
      maxTrailLength: 60,
    },
  });
}

function threeCharges(): WorldState {
  const [halfWidth, halfHeight, center] = [0.95, 1.2, 1.15];
  const start = [
    { x: -0.4, y: 0.3, vx: 0.3, vy: 0.5, charge: 1, color: SKY },
    { x: 0.45, y: 0.1, vx: -0.2, vy: -0.6, charge: 1, color: PINK },
    { x: 0, y: -0.6, vx: 0.5, vy: 0.2, charge: -1, color: AMBER },
  ];
  const sides = [-1, 1] as const;
  return world({
    particles: sides.flatMap((side) =>
      start.map(({ x, y, vx, vy, charge, color }, i) =>
        pt(`${side < 0 ? 'left' : 'right'}${i}`, side * (center + x) + (side > 0 && i === 2 ? 0.001 : 0), y, {
          vx: side * vx,
          vy,
          charge,
          color,
          radius: 9,
        })
      )
    ),
    walls: sides.flatMap((side) =>
      boxWalls(halfWidth, -halfHeight, halfHeight, 1).map((w) => ({
        ...w,
        id: `${w.id}_${side}`,
        x1: w.x1 + side * center,
        x2: w.x2 + side * center,
      }))
    ),
    settings: {
      gravityEnabled: false,
      coulombK: 0.25,
      substeps: 60,
      maxTrailLength: 120,
    },
  });
}

/** 3 × 3 の内側の点と、電位を決めた 4 つの辺 */
function laplaceGrid(): WorldState {
  const step = 1.2;
  const edge = 2 * step;
  const parts: CircuitPart[] = [];
  let count = 0;
  /** 内側の線。中央の点につながる 4 本には、電流計も入れる */
  const link = (from: Point, to: Point) => {
    const resistor = el(`R${++count}`, 'resistor', { resistance: 1 });
    const isMiddle = (p: Point) => p[0] === 0 && p[1] === 0;
    if (isMiddle(to)) parts.push(...line(from, to, [meterAt(from), resistor]));
    else if (isMiddle(from)) parts.push(...line(from, to, [resistor, meterAt(to)]));
    else parts.push(...line(from, to, [resistor]));
  };
  const meterAt = ([x, y]: Point) => el(y > 0 ? 'A1' : x < 0 ? 'A2' : x > 0 ? 'A3' : 'A4', 'ammeter');
  const lines = [-step, 0, step];
  const stops = [-edge, -step, 0, step, edge];
  for (const y of [...lines].reverse()) {
    stops.slice(1).forEach((x, i) => link([rounded(stops[i]), y], [rounded(x), y]));
  }
  for (const x of lines) {
    const down = [...stops].reverse();
    down.slice(1).forEach((y, i) => link([x, rounded(down[i])], [x, rounded(y)]));
  }
  return network([
    ...parts,
    ...wires('top', [-edge, edge], [step, edge]),
    ...column(-edge, edge, step, el('E1', 'battery', { voltage: 8 })),
    ...wires('frame', [-edge, step], [-edge, -edge], [edge, -edge], [edge, step]),
  ]);
}

const rounded = (v: number) => Number(v.toFixed(3));

function percolation(): WorldState {
  const [size, step, top] = [6, 0.4, 1.8];
  return network(
    [0.3, 0.45, 0.6].flatMap((share, k) => {
      // どの格子でも同じ順に導線を足すので、右の格子は、左の格子の導線をすべて含む
      const random = seededRandom(15);
      const left = -3.7 + k * 2.6 - 0.1;
      const at = (i: number, j: number): Point => [rounded(left + i * step), rounded(top - j * step)];
      const parts: CircuitPart[] = [];
      for (let j = 0; j < size; j++) {
        for (let i = 0; i < size; i++) {
          const isRail = j === 0 || j === size - 1;
          const [toRight, toBottom] = [random(), random()];
          if (i < size - 1 && !isRail && toRight < share) parts.push(part(`h${k}_${i}_${j}`, 'wire', at(i, j), at(i + 1, j)));
          if (j < size - 1 && toBottom < share) parts.push(part(`v${k}_${i}_${j}`, 'wire', at(i, j), at(i, j + 1)));
        }
      }
      const [right, bottom, base] = [rounded(left + (size - 1) * step), rounded(top - (size - 1) * step), -1.2];
      return [
        ...parts,
        ...wires(`top${k}`, [left, top], [right, top], [rounded(right + 0.2), top], [rounded(right + 0.2), base]),
        ...wires(`bottom${k}`, [right, bottom], [left, bottom], [left, base]),
        ...row(base, left, rounded(right + 0.2), el(`E${k + 1}`, 'battery', { voltage: 3 }), el(`M${k + 1}`, 'bulb', { warmCurrent: 1 })),
      ];
    }),
    []
  );
}
