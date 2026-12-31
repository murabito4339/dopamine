import { snapToGrid, type PartOf } from '../networks';
import { definePresets, part, wires, world } from '../presetKit';
import type { CircuitPart, PartKind, WorldEvent, WorldState } from '../types';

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

/** 横 4 m ほどの回路と、その右の値までが入る視点 */
const CAMERA = { x: 0.3, y: 0.2, pixelsPerMeter: 80, minWidth: 6.2 };
/** はしごの左端の計器から、右端の値までが入る視点 */
const LADDER_CAMERA = { x: 0.2, y: 0.2, pixelsPerMeter: 62, minWidth: 12.4 };
/** 0.1 F のコンデンサーと組にすると、周期がちょうど 2 秒になるコイル (H) */
const TWO_SECOND_COIL = 1.0132;

export default definePresets({
  field: '電磁気学',
  category: '電気振動',
  presets: [
    {
      id: 'osc-charge-switch',
      name: '電池で充電してから電気振動へ',
      description:
        '6 V の電池で C1 を充電し、1 秒で S1 を開いて、1.5 秒で S2 を閉じます。C1 の電気量がコイルを通って行き来し、周期 2π√(LC) = 1.26 秒の電気振動になります。電流 A1 の最大値は、CV²/2 = LI²/2 から V√(C/L) = 3 A です。',
      camera: CAMERA,
      build: () =>
        network(
          [
            ...column(-2.2, 1.4, -1, el('E1', 'battery', { voltage: 6, resistance: 1 })),
            ...row(1.4, -2.2, -0.6, el('S1', 'switch')),
            ...column(-0.6, 1.4, -1, el('C1', 'capacitor', { capacitance: 0.1 })),
            ...row(1.4, -0.6, 1.8, el('S2', 'switch', { closed: false }), el('A1', 'ammeter')),
            ...column(1.8, 1.4, -1, el('L1', 'inductor', { inductance: 0.4 })),
            ...wires('v', [-2.2, -1], [1.8, -1]),
          ],
          [switchAt(1, 'S1', false), switchAt(1.5, 'S2', true)]
        ),
    },
    {
      id: 'osc-coil-start',
      name: '流れるコイルから始まる電気振動',
      description:
        '始めは、電池からコイルへ 3 A が流れ、C1 の電気量は 0 です。1 秒でスイッチを開くと、コイルの電流が C1 に流れ込んで、電気振動が始まります。V1 の最大値は、LI²/2 = CV²/2 から I√(L/C) = 15 V で、電池の 3 V の 5 倍になります。',
      camera: CAMERA,
      build: () =>
        network(
          [
            ...column(-2.2, 1.4, -1, el('E1', 'battery', { voltage: 3, resistance: 1 })),
            ...row(1.4, -2.2, -0.8, el('S1', 'switch')),
            ...column(-0.8, 1.4, -1, el('A1', 'ammeter'), el('L1', 'inductor', { inductance: 1, current: 3 })),
            ...column(0.8, 1.4, -1, el('C1', 'capacitor', { capacitance: 0.04 })),
            ...column(2.2, 1.4, -1, el('V1', 'voltmeter')),
            ...wires('w', [-0.8, 1.4], [2.2, 1.4]),
            ...wires('v', [-2.2, -1], [2.2, -1]),
          ],
          [switchAt(1, 'S1', false)]
        ),
    },
    {
      id: 'osc-lc-battery',
      name: '電池を含む LC 回路',
      description:
        '1 秒でスイッチを閉じて、空のコンデンサーを、コイルを通して 4 V の電池につなぎます。V1 は 4 V で止まらず、4 V を中心に 0 V と 8 V の間を振動します。V1 が 4 V になった瞬間に電流 A1 が最大で、コイルがその電流を保とうとして行き過ぎるためです。',
      camera: CAMERA,
      build: () =>
        network(
          [
            ...column(-2.2, 1.4, -1, el('S1', 'switch', { closed: false }), el('E1', 'battery', { voltage: 4 })),
            ...row(1.4, -2.2, 0.8, el('A1', 'ammeter'), el('L1', 'inductor', { inductance: 1 })),
            ...column(0.8, 1.4, -1, el('C1', 'capacitor', { capacitance: 0.1 })),
            ...column(2.2, 1.4, -1, el('V1', 'voltmeter')),
            ...wires('w', [0.8, 1.4], [2.2, 1.4]),
            ...wires('v', [-2.2, -1], [2.2, -1]),
          ],
          [switchAt(1, 'S1', true)]
        ),
    },
    {
      id: 'osc-damping',
      name: '抵抗のある電気振動の減衰',
      description:
        '同じコンデンサーとコイルに、違う抵抗を入れました。1 Ω の左は、振動しながら弱まります。2√(L/C) = 10 Ω の中央は、振動せずに最も早く 0 に近づきます。40 Ω の右も振動しませんが、放電がゆっくりで、なかなか 0 になりません。',
      camera: { x: 0.1, y: 0.2, pixelsPerMeter: 74, minWidth: 7.4 },
      build: () =>
        network(
          [1, 10, 40].flatMap((resistance, i) => {
            const n = i + 1;
            const x = -2.6 + i * 2.2;
            return [
              ...column(x, 1.2, -0.8, el(`C${n}`, 'capacitor', { capacitance: 0.04, charge: 0.2 })),
              ...row(1.2, x, x + 1.2, el(`R${n}`, 'resistor', { resistance })),
              ...column(x + 1.2, 1.2, -0.8, el(`L${n}`, 'inductor', { inductance: 1 })),
              ...row(-0.8, x, x + 1.2, el(`w${n}`, 'wire')),
            ];
          })
        ),
    },
    {
      id: 'osc-two-capacitors',
      name: '2 つのコンデンサーの間の振動',
      description:
        '充電した C1 と空の C2 を、コイルでつなぎました。0.4 C の電気量が、C1 と C2 の間を行ったり来たりします。周期は 1.99 秒です。2 つのコンデンサーは直列なので、合成容量の 0.1 F を使って 2π√(LC) と計算できます。',
      camera: CAMERA,
      build: () =>
        network([
          ...column(-1.6, 1.2, -1, el('C1', 'capacitor', { capacitance: 0.2, charge: 0.4 })),
          ...row(1.2, -1.6, 1.4, el('A1', 'ammeter'), el('L1', 'inductor', { inductance: 1 })),
          ...column(1.4, 1.2, -1, el('C2', 'capacitor', { capacitance: 0.2 })),
          ...wires('v', [-1.6, -1], [1.4, -1]),
        ]),
    },
    {
      id: 'osc-diode',
      name: 'LC 回路とダイオード',
      description:
        '1 秒でスイッチを閉じると、電流はダイオードの向きに、半周期の 1 秒間だけ流れて止まります。V1 は 5 V から −5 V に変わり、そのまま保たれます。逆向きに戻る電流を、ダイオードが通さないためです。',
      camera: CAMERA,
      build: () =>
        network(
          [
            ...column(-2, 1.4, -1, el('V1', 'voltmeter')),
            ...wires('w', [-2, 1.4], [-0.6, 1.4]),
            ...column(-0.6, 1.4, -1, el('C1', 'capacitor', { capacitance: 0.1, charge: 0.5 })),
            ...row(1.4, -0.6, 1.8, el('S1', 'switch', { closed: false }), el('D1', 'diode')),
            ...column(1.8, 1.4, -1, el('A1', 'ammeter'), el('L1', 'inductor', { inductance: TWO_SECOND_COIL })),
            ...wires('v', [-2, -1], [1.8, -1]),
          ],
          [switchAt(1, 'S1', true)]
        ),
    },
    {
      id: 'osc-coupled',
      name: '結び付いた 2 つの LC 回路',
      description:
        '始めは C1 だけが充電されています。2 つのコイルの磁束が少しだけ（結合係数 0.1）共有されているので、左の振動が少しずつ右へ移り、5 秒で左がほぼ止まって右だけが振動します。10 秒で、また左へ戻ります。ばねで弱くつないだ 2 つの振り子と同じ動きです。',
      camera: { ...CAMERA, x: 0.1, minWidth: 6.4 },
      build: () =>
        network([
          ...column(-2.4, 1.2, -1, el('C1', 'capacitor', { capacitance: 0.02533, charge: 0.1 })),
          ...row(1.2, -2.4, -0.6, el('A1', 'ammeter')),
          ...column(-0.6, 1.2, -1, el('L1', 'inductor', { inductance: 1, partnerId: 'L2', coupling: 0.1 })),
          ...column(0.6, 1.2, -1, el('L2', 'inductor', { inductance: 1 })),
          ...row(1.2, 0.6, 2, el('A2', 'ammeter')),
          ...column(2, 1.2, -1, el('C2', 'capacitor', { capacitance: 0.02533 })),
          ...wires('v', [-2.4, -1], [-0.6, -1]),
          ...wires('u', [0.6, -1], [2, -1]),
        ]),
    },
    {
      id: 'osc-widen-plates',
      name: '振動の途中で極板を広げる',
      description:
        '同じ電気振動の途中で、極板の間隔を 2 倍に広げます。上は電気量が最大になる 2 秒、下は電気量が 0 になる 2.5 秒です。上は、引き合う極板を離す仕事の分だけエネルギーが 2 倍になり、A1 の最大値が増えます。下は引き合う力がないので、A2 の最大値は変わりません。',
      camera: CAMERA,
      build: () =>
        network(
          [1, 2].flatMap((n) => {
            const top = 1.8 - (n - 1) * 2.2;
            const bottom = top - 1.4;
            return [
              ...column(-1.2, top, bottom, el(`C${n}`, 'capacitor', { capacitance: 0.1, charge: 0.5, separationSpeed: 25 })),
              ...row(top, -1.2, 1, el(`A${n}`, 'ammeter')),
              ...column(1, top, bottom, el(`L${n}`, 'inductor', { inductance: TWO_SECOND_COIL })),
              ...row(bottom, -1.2, 1, el(`w${n}`, 'wire')),
            ];
          }),
          [platesAt(1.98, 'C1', 2), platesAt(2.48, 'C2', 2)]
        ),
    },
    {
      id: 'osc-parametric',
      name: '極板を揺らして育つ電気振動',
      description:
        'コンデンサーの極板を、電気量が最大になるたびに 1.2 倍に広げ、0 になるたびに元へ戻します。広げるときだけ引力に逆らって仕事をするので、振動が少しずつ育ちます。1 往復の振動に 2 回ずつ、15 秒ほど続けると、電流 A1 の最大値は始めの 4 倍を超えます。',
      camera: CAMERA,
      build: () => {
        const wide = 1.2;
        const cycles = 16;
        const [atNarrow, atWide] = [0.5, 0.5 / Math.sqrt(wide)];
        const events = Array.from({ length: cycles }, (_, i) => {
          const start = 2 + i * (atNarrow + atWide);
          return [platesAt(start - 0.01, 'C1', wide), platesAt(start + atWide - 0.01, 'C1', 1)];
        }).flat();
        return network(
          [
            ...column(-1.2, 1.2, -1, el('C1', 'capacitor', { capacitance: 0.1, charge: 0.1, separationSpeed: 10 })),
            ...row(1.2, -1.2, 1, el('A1', 'ammeter')),
            ...column(1, 1.2, -1, el('L1', 'inductor', { inductance: TWO_SECOND_COIL })),
            ...wires('v', [-1.2, -1], [1, -1]),
          ],
          events
        );
      },
    },
    {
      id: 'osc-ladder',
      name: 'LC のはしごを伝わるパルス',
      description:
        'コイルとコンデンサーを並べたはしごを、電圧の山が左から右へ、1 段あたり約 0.5 秒で進みます。上は右端が開いていて、山のままはね返ります。下は右端が導線で短絡していて、谷になって返ります。左端の V1 は正に、V2 は負に振れるので、符号の違いがわかります。',
      camera: LADDER_CAMERA,
      build: () => network([...ladder(1, 1.6, 'open'), ...ladder(2, -0.8, 'short')]),
    },
    {
      id: 'osc-matched-end',
      name: '合った抵抗で反射をなくす',
      description:
        '同じはしごの右端に、抵抗をつなぎました。√(L/C) = 0.5 Ω に合わせた上では、右へ進んだ山が抵抗にすべて吸われ、V1 はほとんど振れません。3 Ω の下では、吸われなかった分が山になってはね返り、始めから 5 秒ほどで V2 に届きます。',
      camera: LADDER_CAMERA,
      build: () => network([...ladder(1, 1.6, 0.5), ...ladder(2, -0.8, 3)]),
    },
  ],
});

/** 決まった時刻に、極板の間隔を始めの separation 倍にする */
function platesAt(time: number, partId: string, separation: number): WorldEvent {
  return {
    id: `${partId}_${time.toFixed(3)}`,
    trigger: { kind: 'time', time: Number(time.toFixed(4)) },
    action: { kind: 'plates', partId, separation },
  };
}

/** 右向きに進む電圧の山を置いたはしご。左端は、返ってきた山を吸う抵抗で終わらせる */
function ladder(n: number, top: number, end: 'open' | 'short' | number): CircuitPart[] {
  const [sections, pitch, inductance] = [6, 1.2, 0.25];
  const impedance = Math.sqrt(inductance);
  const bottom = top - 1.4;
  const first = -2;
  const label = (i: number) => (n - 1) * sections + i;
  /** 左から s 段目の電圧 (V)。幅 5 段の山 */
  const pulse = (s: number) => (Math.abs(s - 3) < 2.5 ? 2 * (1 + Math.cos((Math.PI * (s - 3)) / 2.5)) : 0);
  const at = (i: number) => Number((first + (i - 1) * pitch).toFixed(3));
  const [meter, absorber] = [first - 3, first - 1.4];
  const parts = [
    ...column(meter, top, bottom, el(`V${n}`, 'voltmeter')),
    ...wires(`v${n}`, [meter, top], [absorber, top]),
    ...column(absorber, top, bottom, el(`R${2 * n - 1}`, 'resistor', { resistance: impedance })),
    ...wires(`u${n}`, [absorber, top], [at(1), top]),
  ];
  for (let i = 1; i <= sections; i++) {
    parts.push(
      ...(i === sections && end === 'short'
        ? [part(`short${n}`, 'wire', [at(i), top], [at(i), bottom])]
        : column(at(i), top, bottom, el(`C${label(i)}`, 'capacitor', { capacitance: 1, charge: pulse(i) })))
    );
    if (i < sections) {
      parts.push(
        ...row(top, at(i), at(i + 1), el(`L${label(i)}`, 'inductor', { inductance, current: pulse(i + 0.5) / impedance }))
      );
    }
  }
  const last = typeof end === 'number' ? at(sections) + 1.4 : at(sections);
  if (typeof end === 'number') {
    parts.push(
      ...wires(`e${n}`, [at(sections), top], [last, top]),
      ...column(last, top, bottom, el(`R${2 * n}`, 'resistor', { resistance: end }))
    );
  }
  return [...parts, ...wires(`g${n}`, [meter, bottom], [last, bottom])];
}
