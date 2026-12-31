import {
  body,
  CENTER,
  circuit,
  definePresets,
  DEG,
  hinge,
  INKS,
  part,
  PINK,
  SKY,
  wires,
  world,
} from '../presetKit';
import type { CircuitPart, Conductor, WorldEvent, WorldState } from '../types';

/** 回路の部品だけの世界 */
const circuitWorld = (circuitParts: CircuitPart[], events: WorldEvent[] = []): WorldState =>
  world({ circuitParts, events, settings: { gravityEnabled: false } });

/** 時刻 time に、スイッチ id を閉じるか開く */
const switchAt = (time: number, id: string, closed = true): WorldEvent => ({
  id: `${id}_${time}`,
  trigger: { kind: 'time', time },
  action: { kind: 'switch', circuitId: id, closed },
});

const view = (x: number, y: number, minWidth: number, pixelsPerMeter = 80) => ({
  x,
  y,
  pixelsPerMeter,
  minWidth,
});

/**
 * 電気回路・測定の回路。計器の記号は内部抵抗のない理想の計器なので、
 * 内部抵抗は、別の抵抗として電流計には直列に、電圧計には並列に描く
 */
export default definePresets({
  field: '電磁気学',
  category: '測定の回路',
  presets: [
    {
      id: 'meas-shunt',
      name: '電流計の分流器',
      description:
        'A1 は、0.1 A まで測れる内部抵抗 9 Ω (R1) の電流計です。その 9 分の 1 の 1 Ω (R2) を並列につなぐと、電流の 9/10 がそちらを通ります。A1 の読み 0.1 A を 10 倍すれば、全体の電流 A2 の 1 A がわかります。',
      camera: view(0.2, 0.2, 5.2),
      build: () =>
        circuitWorld([
          part('E1', 'battery', [-1.8, -1], [-1.8, 1], { voltage: 6 }),
          part('A2', 'ammeter', [-1.8, 1], [-0.8, 1]),
          ...wires('a', [-0.8, 1], [-0.8, 1.8]),
          ...wires('b', [-0.8, 1], [-0.8, 0.4]),
          part('R1', 'resistor', [-0.8, 1.8], [0.4, 1.8], { resistance: 9 }),
          part('A1', 'ammeter', [0.4, 1.8], [1.6, 1.8]),
          part('R2', 'resistor', [-0.8, 0.4], [1.6, 0.4], { resistance: 1 }),
          ...wires('c', [1.6, 1.8], [1.6, 0.4]),
          part('R3', 'resistor', [1.6, 0.4], [1.6, -1], { resistance: 5.1 }),
          ...wires('v', [1.6, -1], [-1.8, -1]),
        ]),
    },
    {
      id: 'meas-multiplier',
      name: '電圧計の倍率器',
      description:
        'V1 は、3 V まで測れる内部抵抗 100 Ω (R1) の電圧計です。その 9 倍の 900 Ω (R2) を直列につなぐと、電圧の 9/10 を R2 が受け持ちます。V1 の読み 3 V を 10 倍すれば、電池の 30 V がわかります。',
      camera: view(0.5, 0.2, 5.2),
      build: () =>
        circuitWorld([
          part('E1', 'battery', [-1.6, -1], [-1.6, 1.4], { voltage: 30 }),
          part('V2', 'voltmeter', [-0.4, 1.4], [-0.4, -1]),
          part('R2', 'resistor', [0.8, 1.4], [0.8, 0.2], { resistance: 900 }),
          part('R1', 'resistor', [0.8, 0.2], [0.8, -1], { resistance: 100 }),
          part('V1', 'voltmeter', [2, 0.2], [2, -1]),
          ...wires('w', [-1.6, 1.4], [0.8, 1.4]),
          ...wires('u', [0.8, 0.2], [2, 0.2]),
          ...wires('v', [-1.6, -1], [2, -1]),
        ]),
    },
    {
      id: 'meas-two-connections',
      name: '抵抗を測る 2 つのつなぎ方',
      description:
        '10 Ω の抵抗を、内部抵抗 1 Ω の電流計と 90 Ω の電圧計で測ります。上のつなぎ方では、電圧に電流計の分が入って 11 V ÷ 1 A = 11 Ω と大きめに、下では、電流に電圧計の分が入って 9.9 V ÷ 1.1 A = 9 Ω と小さめに出ます。',
      camera: view(0.3, 0.2, 6.4),
      build: () => {
        const [top, bottom] = [0.8, -2];
        return circuitWorld([
          part('E1', 'battery', [-2.4, top], [-2.4, top + 1.8], { voltage: 11 }),
          part('V1', 'voltmeter', [-1.2, top + 1.8], [-1.2, top]),
          part('R1', 'resistor', [0, top + 1.8], [0, top], { resistance: 90 }),
          ...wires('w', [-2.4, top + 1.8], [0, top + 1.8]),
          part('A1', 'ammeter', [0, top + 1.8], [1.2, top + 1.8]),
          part('R2', 'resistor', [1.2, top + 1.8], [2.4, top + 1.8], { resistance: 1 }),
          part('R3', 'resistor', [2.4, top + 1.8], [2.4, top], { resistance: 10 }),
          ...wires('v', [-2.4, top], [2.4, top]),
          part('E2', 'battery', [-2.4, bottom], [-2.4, bottom + 1.8], { voltage: 11 }),
          part('A2', 'ammeter', [-2.4, bottom + 1.8], [-1.2, bottom + 1.8]),
          part('R4', 'resistor', [-1.2, bottom + 1.8], [0, bottom + 1.8], { resistance: 1 }),
          part('V2', 'voltmeter', [0, bottom + 1.8], [0, bottom]),
          part('R5', 'resistor', [1.2, bottom + 1.8], [1.2, bottom], { resistance: 90 }),
          part('R6', 'resistor', [2.4, bottom + 1.8], [2.4, bottom], { resistance: 10 }),
          ...wires('x', [0, bottom + 1.8], [2.4, bottom + 1.8]),
          ...wires('y', [-2.4, bottom], [2.4, bottom]),
        ]);
      },
    },
    {
      id: 'meas-potentiometer',
      name: '電位差計で起電力を測る',
      description:
        '抵抗線 (R1〜R4) の電圧と、内部抵抗 1 Ω の電池 E2 を比べます。S1・S2・S3 を 2 秒ごとに 1 つずつ閉じると、検流計 A1 は正・0・負になります。S2 では電池に電流が流れず、内部抵抗で電圧が下がらないので、抵抗線の 2 V が起電力そのものになります。',
      camera: view(-0.5, 0.3, 7.2),
      build: () => {
        const taps = [-1.2, 0, 1.2];
        return circuitWorld(
          [
            part('E1', 'battery', [2.4, 2], [-2.4, 2], { voltage: 6 }),
            ...wires('l', [-2.4, 2], [-2.4, 1]),
            ...wires('r', [2.4, 2], [2.4, 1]),
            part('R1', 'resistor', [-2.4, 1], [-1.2, 1], { resistance: 1 }),
            part('R2', 'resistor', [-1.2, 1], [0, 1], { resistance: 1 }),
            part('R3', 'resistor', [0, 1], [1.2, 1], { resistance: 1 }),
            part('R4', 'resistor', [1.2, 1], [2.4, 1], { resistance: 3 }),
            ...taps.map((x, i) =>
              part(`S${i + 1}`, 'switch', [x, 1], [x, 0], { closed: i === 0 })
            ),
            ...wires('t', [-1.2, 0], [1.2, 0], [1.2, -1]),
            part('A1', 'ammeter', [1.2, -1], [-2.4, -1]),
            part('E2', 'battery', [-2.4, -1], [-2.4, 1], { voltage: 2, resistance: 1 }),
            part('V1', 'voltmeter', [-3.6, 1], [-3.6, -1]),
            ...wires('p', [-3.6, 1], [-2.4, 1]),
            ...wires('q', [-3.6, -1], [-2.4, -1]),
          ],
          Array.from({ length: 9 }, (_, i) => i + 1).flatMap((k) => [
            switchAt(2 * k, `S${((k - 1) % 3) + 1}`, false),
            switchAt(2 * k, `S${(k % 3) + 1}`),
          ])
        );
      },
    },
    {
      id: 'meas-meter-bridge',
      name: 'メートルブリッジ',
      description:
        '長さ 1 m の抵抗線を、上から 40 : 60、50 : 50、60 : 40 に分けた 3 つのブリッジです。左の 3 Ω がわかっている抵抗、右の 2 Ω が調べたい抵抗です。60 : 40 の所で電流計が 0 になるので、3 × 40/60 = 2 Ω と求まります。',
      camera: view(0.2, 0, 5.6),
      build: () =>
        circuitWorld([
          ...[40, 50, 60].flatMap((cm, i) => {
            // 図の上でも、幅 4 m の線を cm の割合の所で分ける
            const x = -2 + cm / 25;
            const upper = [2.6, 0.8, -1][i];
            const lower = [1.6, -0.2, -2][i];
            const n = 4 * i;
            return [
              part(`R${n + 1}`, 'resistor', [-2, upper], [x, upper], { resistance: 3 }),
              part(`R${n + 2}`, 'resistor', [x, upper], [2, upper], { resistance: 2 }),
              part(`A${i + 1}`, 'ammeter', [x, upper], [x, lower]),
              part(`R${n + 3}`, 'resistor', [-2, lower], [x, lower], { resistance: cm / 10 }),
              part(`R${n + 4}`, 'resistor', [x, lower], [2, lower], { resistance: 10 - cm / 10 }),
            ];
          }),
          ...wires('l', [-2, 2.6], [-2, -3]),
          ...wires('r', [2, 2.6], [2, -3]),
          part('E1', 'battery', [2, -3], [-2, -3], { voltage: 6 }),
        ]),
    },
    {
      id: 'meas-battery-two-loads',
      name: '電池の E と r を 2 回の測定で求める',
      description:
        '3 秒ごとに、負荷を 4 Ω と 1 Ω で切り替えます。読みは 2 A・8 V と 6 A・6 V です。電流が 4 A 増えると電圧が 2 V 下がるので、内部抵抗は 0.5 Ω です。電流 0 の所まで直線をのばすと、起電力 9 V が求まります。',
      camera: view(0.3, 0.2, 5.4),
      build: () =>
        circuitWorld(
          [
            part('E1', 'battery', [-1.8, -1], [-1.8, 0.2], { voltage: 9, resistance: 0.5 }),
            part('A1', 'ammeter', [-1.8, 0.2], [-1.8, 1.2]),
            part('V1', 'voltmeter', [-0.6, 1.2], [-0.6, -1]),
            part('S1', 'switch', [0.6, 1.2], [0.6, 0.2]),
            part('R1', 'resistor', [0.6, 0.2], [0.6, -1], { resistance: 4 }),
            part('S2', 'switch', [1.8, 1.2], [1.8, 0.2], { closed: false }),
            part('R2', 'resistor', [1.8, 0.2], [1.8, -1], { resistance: 1 }),
            ...wires('w', [-1.8, 1.2], [1.8, 1.2]),
            ...wires('v', [-1.8, -1], [1.8, -1]),
          ],
          [1, 2, 3, 4, 5, 6].flatMap((k) => [
            switchAt(3 * k, 'S1', k % 2 === 0),
            switchAt(3 * k, 'S2', k % 2 === 1),
          ])
        ),
    },
    {
      id: 'meas-voltmeter-loading',
      name: '電圧計をつなぐと電圧が変わる',
      description:
        '12 V を 2 等分した所の電圧を、内部抵抗 1000 Ω の電圧計で測ります。2 秒に内部抵抗をつなぐと、上の 1000 Ω の回路では 6 V だった電圧が 4 V に下がります。下の 10 Ω の回路では、電圧計に流れる電流が無視できるので、約 5.97 V とほとんど変わりません。',
      camera: view(0.2, 0.2, 6.2),
      build: () => {
        const rig = (n: number, y: number, resistance: number) => [
          part(`E${n}`, 'battery', [-2.2, y], [-2.2, y + 2], { voltage: 12 }),
          ...wires(`w${n}`, [-2.2, y + 2], [-1, y + 2]),
          part(`R${3 * n - 2}`, 'resistor', [-1, y + 2], [-1, y + 1], { resistance }),
          part(`R${3 * n - 1}`, 'resistor', [-1, y + 1], [-1, y], { resistance }),
          part(`V${n}`, 'voltmeter', [0.4, y + 1], [0.4, y]),
          ...wires(`u${n}`, [-1, y + 1], [0.4, y + 1]),
          part(`S${n}`, 'switch', [0.4, y + 1], [1.6, y + 1], { closed: false }),
          part(`R${3 * n}`, 'resistor', [1.6, y + 1], [1.6, y], { resistance: 1000 }),
          ...wires(`v${n}`, [-2.2, y], [1.6, y]),
        ];
        return circuitWorld(
          [...rig(1, 0.6, 1000), ...rig(2, -2.2, 10)],
          [switchAt(2, 'S1'), switchAt(2, 'S2')]
        );
      },
    },
    {
      id: 'meas-four-terminal',
      name: '4 端子法',
      description:
        '1 Ω の抵抗 (R2 と R5) を、1 本 0.2 Ω の導線を通して測ります。上は、電圧計が導線の電圧まで拾うので 1.4 V ÷ 1 A = 1.4 Ω になります。下は、電流の流れない別の導線 (R7・R8) で抵抗の両端だけを測るので、正しく 1 Ω になります。',
      camera: view(0.2, 0.2, 6),
      build: () => {
        const line = { resistance: 0.2 };
        const [top, bottom] = [0.8, -2];
        const source = (n: number, y: number) => [
          part(`E${n}`, 'battery', [-2, y], [-2, y + 1.6], { voltage: 1.4 }),
          part(`A${n}`, 'ammeter', [-2, y + 1.6], [-0.8, y + 1.6]),
          ...wires(`v${n}`, [-2, y], [-0.8, y]),
        ];
        return circuitWorld([
          ...source(1, top),
          part('V1', 'voltmeter', [-0.8, top + 1.6], [-0.8, top]),
          part('R1', 'resistor', [-0.8, top + 1.6], [0.4, top + 1.6], line),
          part('R2', 'resistor', [0.4, top + 1.6], [0.4, top], { resistance: 1 }),
          part('R3', 'resistor', [0.4, top], [-0.8, top], line),
          ...source(2, bottom),
          part('R4', 'resistor', [-0.8, bottom + 1.6], [0.4, bottom + 1.6], line),
          part('R5', 'resistor', [0.4, bottom + 1.6], [0.4, bottom], { resistance: 1 }),
          part('R6', 'resistor', [0.4, bottom], [-0.8, bottom], line),
          part('R7', 'resistor', [0.4, bottom + 1.6], [1.8, bottom + 1.6], line),
          part('V2', 'voltmeter', [1.8, bottom + 1.6], [1.8, bottom]),
          part('R8', 'resistor', [1.8, bottom], [0.4, bottom], line),
        ]);
      },
    },
    {
      id: 'meas-galvanometer',
      name: '検流計の針が振れるしくみ',
      description:
        '磁石の間のコイルを端から見た図です。1 秒にスイッチを閉じると、左右の辺が上下逆向きの力を受けて回り、戻そうとするばねとつり合う角度で止まります。電流が 2 倍の右は、振れる角度も 20° の 2 倍の 40° になります。',
      camera: { x: 0, y: -0.1, pixelsPerMeter: 110, minWidth: 5.4 },
      build: galvanometers,
    },
    {
      id: 'meas-ohmmeter',
      name: 'テスターの抵抗計',
      description:
        'テスターの中には、3 V の電池と 10 Ω の抵抗 (R1〜R4) があります。左から 0・10・20・30 Ω をはさむと、電流は 0.3・0.15・0.1・0.075 A です。抵抗が等しく増えても電流の減り方は小さくなっていくので、抵抗の目盛りは等間隔になりません。',
      camera: view(0.5, 0.2, 7.2),
      build: () =>
        circuitWorld([
          part('E1', 'battery', [-2.6, -1.4], [-2.6, 1.8], { voltage: 3 }),
          ...[0, 10, 20, 30].flatMap((resistance, i) => {
            const [at, n] = [[-1.4, 0, 1.4, 2.8][i], i + 1];
            return [
              part(`A${n}`, 'ammeter', [at, 1.8], [at, 0.8]),
              part(`R${n}`, 'resistor', [at, 0.8], [at, -0.2], { resistance: 10 }),
              ...(resistance > 0
                ? [part(`R${n + 4}`, 'resistor', [at, -0.2], [at, -1.4], { resistance })]
                : wires('zero', [at, -0.2], [at, -1.4])),
            ];
          }),
          ...wires('w', [-2.6, 1.8], [2.8, 1.8]),
          ...wires('v', [-2.6, -1.4], [2.8, -1.4]),
        ]),
    },
  ],
});

/** 半径方向の磁場の中のコイル。2 本の辺が、腕といつも直角の力を受ける */
function galvanometers(): WorldState {
  const [arm, height] = [0.4, 0.7];
  const stiffness = 1;
  // 1 A で 20° 振れるようにする
  const coupling = (stiffness * 20 * DEG) / (2 * arm);
  const rigs = [
    { key: 'one', x: -1.4, voltage: 1, color: SKY },
    { key: 'two', x: 1.4, voltage: 2, color: PINK },
  ].map(({ key, x, voltage, color }) => {
    const side = (sign: 1 | -1): Conductor => ({
      targetId: `coil_${key}`,
      targetLocal: { x: sign * arm, y: 0 },
      angle: -sign * 90 * DEG,
      turnsWithBody: true,
      shape: { kind: 'wire', length: 1, outward: sign === 1 },
      field: coupling,
    });
    const pole = (name: string, dx: number, ink: string) =>
      body(`${name}_${key}`, { kind: 'rect', width: 0.4, height: 1.2 }, x + dx, height, {
        motionType: 'static',
        color: ink,
      });
    return {
      bodies: [
        pole('north', -0.85, INKS.positive),
        pole('south', 0.85, INKS.negative),
        body(`coil_${key}`, { kind: 'rect', width: 1, height: 0.12 }, x, height, { color }),
      ],
      hinge: hinge(`axis_${key}`, `coil_${key}`, CENTER, { x, y: height }, {
        springEnabled: true,
        springK: stiffness,
        springDamping: 0.3,
      }),
      circuit: circuit(`loop_${key}`, x, -0.9, [side(1), side(-1)], {
        resistance: 1,
        source: { kind: 'dc', voltage },
        closed: false,
      }),
    };
  });
  return world({
    bodies: rigs.flatMap((r) => r.bodies),
    hinges: rigs.map((r) => r.hinge),
    circuits: rigs.map((r) => r.circuit),
    events: rigs.map((r) => switchAt(1, r.circuit.id)),
    settings: { gravityEnabled: false, maxTrailLength: 0 },
  });
}
