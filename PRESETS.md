# プリセットの足し方

このファイルだけを読めば、新しいプリセットを足せます。
**`src/engine/presetGallery/` に `.ts` ファイルを置くだけ**で、自動で読み込まれて目次に出ます。ほかのファイルは変えません。

## 手順

1. `presetGallery/` に新しいファイルを作る。近い分類のファイルに 1 件書き足してもよい。
2. 下の形で書く。`export default definePresets({ … })` が、目次に載る中身になる。
3. [確認する](#確認)。

```ts example
// src/engine/presetGallery/12-pendulum-lengths.ts
import { COLORS, DEG, definePresets, pin, pt, rodBetween, world } from '../presetKit';
import type { WorldState } from '../types';

export default definePresets({
  field: '力学',
  category: '振り子・カオス',
  presets: [
    {
      id: 'pendulum-lengths',
      name: '振り子の長さと周期',
      description: '長さが 4 倍の振り子は、周期が 2 倍になります。いちばん短い振り子が 2 往復するあいだに、いちばん長い振り子は 1 往復します。',
      build: pendulumLengths,
    },
  ],
});

function pendulumLengths(): WorldState {
  const pivot = pin('pivot', 0, 1.6);
  const bobs = [0.4, 0.9, 1.6].map((length, i) => {
    const angle = 20 * DEG;
    return pt(`bob${i}`, length * Math.sin(angle), 1.6 - length * Math.cos(angle), {
      color: COLORS[i],
    });
  });
  return world({
    particles: [pivot, ...bobs],
    rods: bobs.map((bob) => rodBetween(pivot, bob)),
    settings: { maxTrailLength: 60 },
  });
}
```

ファイルごとに決めるもの:

| 項目 | 決まり |
|---|---|
| ファイル名 | 英小文字とハイフン。**目次にはファイル名の順に並ぶ**ので、頭に番号を付ける（10 番台が力学、20 番台が電磁気学、30 番台が熱・統計、40 番台が座標系、50 番台が波） |
| `field` | 目次の大見出し。`力学` / `電磁気学` / `熱・統計` / `波` / `座標系` のどれか |
| `category` | 目次の小見出し。いまあるのは `剛体・積み木` / `振り子・カオス` / `ばね・波` / `宇宙・天体` / `曲線・放物運動` / `衝突・たくさんの玉` / `機械・からくり` / `途中で切る・分かれる` / `電磁気学` / `回路` / `場の範囲と力線` / `枝分かれのある回路` / `気体` / `気体の圧力と状態変化` / `熱機関` / `コックでつないだ気体` / `熱量と熱の移動` / `分子間力` / `弦と気柱` / `水面を広がる波` / `座標系`。同じ名前のファイルは、1 つの見出しにまとまる |
| `presets` | プリセットの配列。この順に並ぶ |

`presets` の 1 件ごとに書くもの:

| 項目 | 決まり |
|---|---|
| `id` | 英小文字とハイフン。ほかと重ならないこと（重なると読み飛ばされ、ブラウザのコンソールにエラーが出る） |
| `name` | 20 字くらいまで。補足は半角の `( )` に入れる |
| `description` | 1〜3 文。**何が起きるか**と**なぜか**を、見て確かめられる言葉で書く。「美しい」などの感想は書かない |
| `camera` | 省略可。`{ x, y, pixelsPerMeter }`。省略すると `{ x: 0, y: 0.25, pixelsPerMeter: 130 }`。`minWidth`（m）を足すと、狭い画面でも横にその長さが収まるように縮む |
| `show` | 省略可。`{ fieldLines: true, equipotentials: true }` で、電気力線・磁力線と等電位線を始めから表示する |
| `build` | 組み立てる関数 |

守ること:

- **毎回まったく同じ状態を返す。** 「最初に戻す」は関数を呼び直すだけなので、`Math.random()` や時刻を使うと戻らない。ばらつきが欲しいときは `seededRandom(番号)` を使う。
- **値は JSON にできるものだけ。** 関数やクラスを入れない。
- **エンジンの計算は書き換えない。** プリセットのためだけに `solver.ts` などを変えない。

## 座標と単位

- x は右、y は**上**が正。長さは m、質量は kg、時間は s、力は N、角度は **rad**（反時計回りが正）。度で書くときは `20 * DEG`。
- 標準の視点で PC に表示すると、およそ x = −2.7〜2.7、y = −2.3〜2.8 が見える。**動きまわる範囲も含めて、この中に収める。** 収まらないときは `camera` の `pixelsPerMeter` を小さくする。スマホでは横がおよそ −1.4〜1.4 に狭まる。
- 剛体の `x`, `y` は**重心**。三角形の重心は、底辺から高さの 1/3 の所にある。
- 質点の `radius` だけは**画面上の px**（標準 10）。物理の半径は `radius * PX` (m) で、最小 0.03 m。つまり標準の質点の半径は約 0.077 m。

## 用意されているヘルパー

`src/engine/presetKit.ts` にあり、`../presetKit` から import して使います。省略した項目には標準の値が入ります。

| 呼び方 | 作るもの |
|---|---|
| `world({ particles, bodies, …, settings })` | 全体。**書かなかった要素は空、設定は標準値**になる。名前（P1, B1…）も自動で付く |
| `pt(id, x, y, { … })` | 質点。標準は 1 kg・静止・青・半径 10 px |
| `pin(id, x, y)` | 動かない点（灰色の四角） |
| `body(id, shape, x, y, { … })` | 剛体。標準は 1 kg・自由に動く・反発 0.1・摩擦 0.5 |
| `floorBody(y, 幅 = 7, 摩擦 = 0.6)` | 床にする固定の板。厚さ 0.28 m なので、**上の面は y + 0.14** |
| `wall(id, x1, y1, x2, y2, 反発 = 0.5, 摩擦 = 0.05)` | 直線の壁・坂 |
| `boxWalls(半分の幅, 下の y, 上の y, 反発)` | 四方を囲む摩擦のない壁 4 枚（配列）。x = 0 が中心 |
| `rampCurve(id, points, 反発 = 0, 色)` | 点の列に沿った曲がった台 |
| `rodBetween(a, b)` | 質点どうしの棒。長さは今の距離 |
| `springBetween(a, b, k, 減衰, 自然長?)` | 質点どうしのばね。自然長を省くと今の距離 |
| `hinge(id, 剛体の id, 剛体側の点, 相手側の点, { … })` | 回転軸 |
| `localToWorld(body, { x, y })` | 剛体上の点が、ワールドのどこにあるか |
| `circleIntersection(a, ra, b, rb, side)` | 2 円の交点。リンク機構の関節の位置を求めるのに使う |
| `fieldRegion(id, x, y, 幅, 高さ, { … })` | 区切った場。(x, y) は**中心**。`magnetic`, `electricX`, `electricY` を省くと 0 |
| `barOn(id, 長さ, 力の向き)` | 質点に付けた導体棒。全体の一様な磁場を使う |
| `circuit(id, x, y, 導線の配列, { … })` | 回路。標準は 1 Ω・電源なし・スイッチは閉じている |
| `createLoop(剛体の id, 幅, 高さ)` | 長方形の剛体のふちを一周する、四角いコイルの導線の配列。幅と高さは剛体に合わせる |
| `part(id, 種類, [x1, y1], [x2, y2], { … })` | 枝分かれのある回路の部品。端の位置が同じものどうしがつながる。id の終わりの数字が、画面での番号になる |
| `wires(id, [x, y], [x, y], …)` | 点を順に結ぶ導線の**配列**。`...wires(…)` と書いて加える |
| `cylinder(id, x, y, { … })` | ピストンの付いた筒。(x, y) は**底の中心**。`{ cylinder, piston }` を返す |
| `withCycle(筒とピストン, { kind, high, low, … })` | 決まった順に状態を変えるサイクルを付ける |
| `vessel(id, x, y, { … })` | ピストンのない、体積の変わらない容器。(x, y) は**端の中心**で、標準は右向き |
| `pipe(id, [筒の id, 部屋], [筒の id, 部屋], { … })` | コックの付いた管。始めは閉じている |
| `createBodyHeat({ … })` | 剛体の温度と熱。剛体の `heat` に書く |
| `heatLink(id, 端, 端, 熱の通しやすさ)` | 熱の通り道。端は、剛体の id か `[筒の id, 部屋]` |
| `rotatingFrame(omega, 慣性系から見るか = false)` | 回転系の設定 |
| `distance(a, b)` | 2 点の距離 |
| `seededRandom(番号)` | 0 以上 1 未満の、毎回同じ乱数を返す関数 |

定数: `DEG`（度 → rad）、`G0`（9.8）、`PX`（px → m）、`CENTER`（`{ x: 0, y: 0 }`）。
色は[見た目](#見た目)を参照。

## 置けるもの

どの例も、そのまま関数の戻り値にできます。

### 質点

`vx` `vy`（初速）、`mass`、`charge`（電荷 C）、`color`、`radius`、`isFixed` を指定できる。回転はしない。

```ts example
world({
  particles: [pt('ball', -2, 0, { vx: 3, vy: 5, mass: 0.5, color: PINK })],
})
```

### 剛体

形は 4 種類: `{ kind: 'circle', radius }`、`{ kind: 'rect', width, height }`、`{ kind: 'right-triangle', width, height }`（直角は左下）、`{ kind: 'equilateral-triangle', size }`。

動き方は `motionType` で決める。

- `'dynamic'`（標準）: 力を受けて動く。
- `'static'`: 動かない台や壁。
- `'kinematic'`: 決めたとおりに動く。`kinematic: { vx, vy, omega, ampX, ampY, freq }` で、一定の速度・回転・振動（振幅 m、周波数 Hz）を与える。**6 項目すべてを書く。**

```ts example
world({
  bodies: [
    floorBody(-1.4),
    body('box', { kind: 'rect', width: 0.5, height: 0.3 }, 0.6, 0.5, { angle: 20 * DEG, mass: 2 }),
    body('fan', { kind: 'rect', width: 1.4, height: 0.1 }, 0, -0.4, {
      motionType: 'kinematic',
      color: PINK,
      kinematic: { vx: 0, vy: 0, omega: 2, ampX: 0, ampY: 0, freq: 1 },
    }),
  ],
})
```

### 壁と曲線

`wall` と `rampCurve` には質点も剛体も当たる。レール（`mode: 'rail'`）は**質点専用**で、始めにレールの上（0.12 m 以内）に置いた質点が、外れずに滑る。

```ts example
world({
  particles: [pt('bead', -1, 1, { color: PINK }), pt('ball', 1.2, 1.5)],
  walls: [wall('slope', 0.4, -0.6, 2.2, 0.4, 0.3, 0)],
  curves: [
    {
      id: 'rail',
      mode: 'rail',
      points: Array.from({ length: 41 }, (_, i) => {
        const x = -1 + i / 20;
        return { x, y: x * x };
      }),
      restitution: 0,
      friction: 0,
      color: INKS.magenta,
    },
  ],
})
```

曲線の点は、進行方向に 40〜100 点ほど並べるとなめらかになる。
サイクロイドなどの決まった曲線は、`curveUtils.ts` の `generateCurvePoints(spec)` で点を作れる。`spec` も一緒に入れておくと、画面で形を編集できる。

### 棒・ばね・紐・滑車

端は、質点なら `aId` だけ、**剛体なら `aId` と `aLocal`（重心から見た点）の両方**を書く。`aLocal` を忘れると、剛体につながらない。

```ts example
(() => {
  const top = pin('top', -1.2, 1.5);
  const bob = pt('bob', -1.2, 0.3);
  return world({
    particles: [top, bob, pin('hook', 1, 1.5), pin('axle', 0, 1.5), pt('m1', -0.3, 0.2), pt('m2', 0.3, 0.4, { mass: 1.5 })],
    bodies: [body('sign', { kind: 'rect', width: 0.8, height: 0.3 }, 1, 0.4)],
    // ばね: 質点どうしなら springBetween、剛体につなぐときは直接書く
    springs: [springBetween(top, bob, 30, 0.1, 0.9)],
    // 紐: たるむ。length より離れたときだけ引く
    ropes: [
      { id: 'rope1', aId: 'hook', bId: 'sign', bLocal: { x: -0.4, y: 0.15 }, length: 1.05 },
      { id: 'rope2', aId: 'hook', bId: 'sign', bLocal: { x: 0.4, y: 0.15 }, length: 1.05 },
    ],
    // 滑車: a → 滑車 → b の合計の長さが length を超えない
    pulleys: [{ id: 'pulley', pulleyId: 'axle', aId: 'm1', bId: 'm2', length: 2.6 }],
  });
})()
```

滑車に `radius`（輪の半径 m）を付けると、紐は輪に接して垂れる。輪の左右の端の真下に物を置けば、紐は真下へ引く。このときの `length` は、2 点の距離の和ではなく `pulleyPath(a, b, 軸, 半径)!.length` で求める。

棒は `rods: [{ id, aId, bId, length }]`。質点どうしなら `rodBetween(a, b)`。
棒の `length` は、最初の 2 点の距離と必ず一致させる。ずれていると、始めの一瞬で引き戻されて跳ねる。

ばね・棒・紐・回転軸には `breakForce`（N）を付けられる。その力を超えると壊れる。

### 回転軸とモーター

`hinge(id, 剛体, 剛体側の点, 相手側の点, 設定)`。剛体側の点は、その剛体の**重心から見た**位置。

- 背景に留める: 相手側の点は**ワールドの座標**。
- 剛体どうしをつなぐ: 設定に `bodyBId` を書き、相手側の点は**相手の重心から見た**位置にする。重なる 2 つをつなぐときは `noCollide: true` も付ける。

```ts example
world({
  bodies: [
    // 左端を (0, 0.8) に留めた腕を、モーターで回す
    body('arm', { kind: 'rect', width: 1, height: 0.1 }, 0.5, 0.8),
    // 腕の先に、もう 1 本をつなぐ
    body('tail', { kind: 'rect', width: 0.8, height: 0.1 }, 1.4, 0.8, { color: PINK }),
  ],
  hinges: [
    hinge('motor', 'arm', { x: -0.5, y: 0 }, { x: 0, y: 0.8 }, { motorEnabled: true, motorSpeed: 2 }),
    hinge('elbow', 'arm', { x: 0.5, y: 0 }, { x: -0.4, y: 0 }, { bodyBId: 'tail', noCollide: true }),
  ],
})
```

| 設定 | 意味 |
|---|---|
| `motorEnabled`, `motorSpeed`, `maxMotorTorque` | 目標の角速度（rad/s、反時計回りが正）で回す。最大トルクの標準は 50 N·m |
| `springEnabled`, `springK`, `springDamping`, `restAngle` | `restAngle` に戻すばね |
| `limitEnabled`, `limitLower`, `limitUpper` | 曲がる範囲。`restAngle` から測る (rad) |

角度と角速度は、背景に留めたときは**その剛体**のもの、剛体どうしのときは**最初の剛体から見た相手**（`bodyBId`）のもの。

### スライダー・歯車・ねじりばね・スラスター

```ts example
world({
  particles: [
    pin('left', -1.9, -1), pin('center', -1.5, -1), pt('tip', -1.5, -0.4),
    pt('rocket', 1.5, -1, { color: GREEN }),
  ],
  bodies: [
    // 円盤の間隔 = 半径の和 なら歯車、離すならベルト
    body('gearA', { kind: 'circle', radius: 0.3 }, -1, 1),
    body('gearB', { kind: 'circle', radius: 0.6 }, -0.1, 1, { color: PINK }),
    body('block', { kind: 'rect', width: 0.4, height: 0.3 }, 0, -0.5, { vx: 1, color: AMBER }),
  ],
  hinges: [
    hinge('axisA', 'gearA', CENTER, { x: -1, y: 1 }, { motorEnabled: true, motorSpeed: 3 }),
    hinge('axisB', 'gearB', CENTER, { x: -0.1, y: 1 }),
  ],
  gears: [{ id: 'mesh', kind: 'mesh', bodyAId: 'gearA', bodyBId: 'gearB' }], // ベルトは kind: 'belt'
  sliders: [
    {
      id: 'groove',
      targetId: 'block',
      targetLocal: CENTER, // 質点に付けるときは書かない
      x: 0,
      y: -0.5,
      angle: 0, // 溝の向き (rad)
      limitEnabled: true,
      minOffset: -0.8, // (x, y) から溝に沿って測った範囲 (m)
      maxOffset: 0.8,
      lockRotation: true, // 剛体を restAngle の向きに保つ
      restAngle: 0,
    },
  ],
  // left → center → tip の角度を restAngle に戻す
  torsionSprings: [
    { id: 'torsion', aId: 'left', centerId: 'center', bId: 'tip', k: 8, damping: 0.2, restAngle: -90 * DEG },
  ],
  thrusters: [
    {
      id: 'thruster',
      targetKind: 'particle', // 剛体なら 'body'
      targetId: 'rocket',
      localOffset: CENTER, // 剛体の、重心から見た噴射の位置
      localAngle: 90 * DEG, // 押す向き。剛体に付けると一緒に回る
      mode: 'constant', // 'oscillating' は force + oscAmplitude·sin(2π·oscFreq·t)、'manual' は T キーで噴射
      force: 12,
      oscAmplitude: 0,
      oscFreq: 1,
      manualActive: false,
    },
  ],
})
```

歯車には必ず、それぞれの円盤を支える回転軸を付ける。

### 電場・磁場・クーロン力

質点や剛体に `charge` を付け、場は `settings` に書く。

```ts example
world({
  particles: [
    pt('plus', -2, 0.5, { vx: 2, charge: 1, color: INKS.positive }),
    pt('minus', -2, -0.5, { vx: 2, charge: -1, color: INKS.negative }),
  ],
  settings: {
    gravityEnabled: false,
    coulombEnabled: false, // 電荷どうしの力を見せないときは切る（標準は入）
    magneticField: 3, // 手前向きが正。電場は electricFieldX, electricFieldY
  },
})
```

範囲を区切るときは `fieldRegions` に書く。全体の場には足し合わせる。

```ts example
world({
  particles: [pt('ion', -2, -0.8, { vx: 2, charge: 1, color: INKS.positive })],
  fieldRegions: [
    // 左の範囲で加速して、右の磁場で曲げる
    fieldRegion('gap', -1.2, 0, 0.4, 2, { electricX: 5 }),
    fieldRegion('magnet', 0.8, 0, 2.4, 2.4, { magnetic: -3 }),
  ],
  settings: { gravityEnabled: false },
})
```

- 円にするときは `{ ...fieldRegion('m', 0, 0, 1, 1, { magnetic: 2 }), shape: { kind: 'circle', radius: 1.2 } }`。
- `electricFrequency`（Hz）を書くと、電場が sin で向きを入れ替える。
- 半径は mv/(qB)。範囲の中に収まるように決める。

質点に `wireCurrent`（A、手前向きが正）を付けると、紙面に垂直な導線になる。導線どうしは `wireK`·I₁I₂/r の力で、同じ向きなら引き合い、逆向きなら反発する。

```ts example
world({
  particles: [
    pt('a', -0.6, 0, { wireCurrent: 2, color: AMBER }),
    pt('b', 0.6, 0, { wireCurrent: 2, color: AMBER }),
  ],
  settings: { gravityEnabled: false },
})
```

### 回路と動く導線

磁場の中で動く導体棒やコイルを、回路につなぐ。`circuits` の回路は枝分かれのない 1 つの輪で（枝分かれさせるときは[次の節](#枝分かれのある回路)）、導線を 2 本以上書くと直列になる。

```ts example
world({
  particles: [pt('bar', -1, 1.5, { mass: 0.1 }), pt('coil', 1, 0.5, { color: AMBER })],
  walls: [wall('stop', -1.4, -0.6, -0.6, -0.6, 0)],
  circuits: [
    // (x, y) は回路図の中心。導線の真下に、1 m ほど離して置くと見やすい
    circuit('left', -1, -1.25, [barOn('bar', 0.8, 90 * DEG)], { resistance: 2 }),
    circuit(
      'right',
      1,
      -1.25,
      [
        {
          targetId: 'coil', // 剛体に付けるときは targetLocal（重心から見た点）も書く
          angle: 90 * DEG,
          shape: { kind: 'coil', turns: 10, radius: 0.1 },
          field: 1, // この導線だけにかかる磁場 (T)。導体棒で省くと settings.magneticField
        },
      ],
      { resistance: 0.5, source: { kind: 'dc', voltage: 1 } }
    ),
  ],
  settings: { magneticField: 2.5, maxTrailLength: 0 },
})
```

| 設定 | 意味 |
|---|---|
| 導線の `angle` | **正の電流が受ける力の向き** (rad)。導体棒はこれと垂直に描かれる。起電力 −Bℓv は、この向きの速さ v で決まる |
| 導線の `shape` | `{ kind: 'bar', length }` か `{ kind: 'coil', turns, radius }`、または紙面に垂直な導線の `{ kind: 'wire', length, outward }`（`outward` は、正の電流が手前向きか）。コイルの Bℓ は 2πNrB。`wire` には `field` が要る |
| 導線の `turnsWithBody` | `true` で、`angle` が剛体と一緒に回る（剛体から見た向きになる） |
| `resistance`, `inductance`, `capacitance` | R (Ω)、L (H)、C (F)。`capacitance` を書かなければコンデンサーなし。始めの電気量は `charge` |
| `source` | `{ kind: 'none' }`、`{ kind: 'dc', voltage }`、`{ kind: 'ac', amplitude, frequency }`、`{ kind: 'position', maxVoltage, k, origin }`（1 本目の導線が `origin` からずれた分を、戻す向きの電圧） |
| `closed` | `false` でスイッチを開く。電流は流れず、起電力だけが読める |

- 同じレールに乗る 2 本の棒は、2 本目の `angle` を 180° 逆にする（輪を一周すると、電流の向きが逆になるため）。
- 落ちる棒の終端速度は mgR/(Bℓ)²。画面の中で動きが見えるように、R と Bℓ を選ぶ。

磁場に出入りする四角いコイルは、`createLoop` で作る。

```ts example
world({
  bodies: [body('loop', { kind: 'rect', width: 0.7, height: 0.6 }, -1.2, 0.5, { vx: 1 })],
  circuits: [circuit('coil', 0, -1.4, createLoop('loop', 0.7, 0.6), { resistance: 2 })],
  fieldRegions: [fieldRegion('magnet', 0.8, 0.5, 2, 1.6, { magnetic: 2 })],
  settings: { gravityEnabled: false },
})
```

### 枝分かれのある回路

部品を `circuitParts` に並べる。端の位置が重なればつながり、導線には途中にもつなげる。線が交わるだけでは、つながらない。

```ts example
world({
  circuitParts: [
    part('E1', 'battery', [-1.5, -0.8], [-1.5, 1.2], { voltage: 6, resistance: 1 }),
    part('S1', 'switch', [-1.5, 1.2], [-0.5, 1.2], { closed: false }),
    part('R1', 'resistor', [-0.5, 1.2], [-0.5, -0.8], { resistance: 2 }),
    part('C1', 'capacitor', [1, 1.2], [1, -0.8], { capacitance: 0.5 }),
    ...wires('top', [-0.5, 1.2], [1, 1.2]),
    ...wires('bottom', [-1.5, -0.8], [1, -0.8]),
  ],
  events: [
    { id: 'on', trigger: { kind: 'time', time: 1 }, action: { kind: 'switch', circuitId: 'S1', closed: true } },
    { id: 'pull', trigger: { kind: 'button' }, action: { kind: 'plates', partId: 'C1', separation: 2 } },
  ],
  settings: { gravityEnabled: false },
})
```

| 種類 | 値（省略すると標準の値） |
|---|---|
| `'wire'` `'ammeter'` `'voltmeter'` | なし。電流計は直列に、電圧計は並列につなぐ |
| `'battery'` | `voltage`, `resistance`（内部抵抗）。**2 つ目の点が正極** |
| `'ac'` | `amplitude`, `frequency`。電圧は `amplitude` × sin(2πft) |
| `'resistor'` | `resistance` |
| `'capacitor'` | `capacitance`, `charge`（1 つ目の点の側の電気量）, `separation`（極板の間隔 ÷ 比誘電率が、始めの何倍か）, `separationSpeed`（1 秒に何倍動くか） |
| `'inductor'` | `inductance`, `resistance`, `current`。相互誘導は、片方だけに `partnerId`（相手の id）と `coupling`（−1〜1）を書く |
| `'switch'` | `closed` |
| `'bulb'` | `resistance`（冷たいとき）, `warmCurrent`（熱くなり始める電流） |
| `'diode'` | `forwardVoltage`。1 つ目の点から 2 つ目の点へだけ流れる |
| `'conductor'` | `conductor`（`barOn` などで作る、磁場の中を動く導線）, `resistance` |

- 端の位置は 0.2 m の倍数にそろえる。画面から足す部品も、同じ方眼に置かれる。
- 部品の値は横に出る。縦に並べる列は 1 m ほど離すと、重ならない。

### 途中で起こすこと

`events` に書く。`trigger` は決まった時刻 `{ kind: 'time', time }` か、図の右下に出るボタン `{ kind: 'button' }`。

```ts example
(() => {
  const hook = pin('hook', 0, 1.5);
  const ball = pt('ball', 0, 0.5, { color: PINK });
  return world({
    particles: [hook, ball, pt('shell', -1.5, 1, { vx: 1, color: SKY })],
    ropes: [{ id: 'string', aId: 'hook', bId: 'ball', length: 1 }],
    events: [
      // 1 秒後に糸を切る
      { id: 'cut', trigger: { kind: 'time', time: 1 }, action: { kind: 'remove', targetKind: 'rope', targetId: 'string' } },
      // ボタンで 2 つに分ける。ratio は 1 つ目の質量の割合、energy は放出するエネルギー (J)、angle は 1 つ目の飛ぶ向き
      { id: 'burst', trigger: { kind: 'button' }, action: { kind: 'split', targetId: 'shell', ratio: 0.5, energy: 2, angle: 0 } },
    ],
  });
})()
```

- `remove` の `targetKind` は `'rope'` `'rod'` `'spring'` `'pulley'` `'hinge'` `'slider'` `'wall'`。
- スイッチは `{ kind: 'switch', circuitId, closed }`。`circuitId` には、1 つの輪の回路の id か、部品のスイッチの id を書く。
- コンデンサーの極板は `{ kind: 'plates', partId, separation }`。`separation` 倍の間隔まで、`separationSpeed` の速さで動く。
- シリンダーのヒーターは `{ kind: 'heater', cylinderId, chamber, power }`。`chamber` は底から数えた部屋の番号（0 から）、`power` は W で、0 なら切る。剛体の中のヒーターは `{ kind: 'body-heater', targetId, power }`。
- コックは `{ kind: 'valve', pipeId, isOpen }`。
- 固定した剛体を動けるようにするのは `{ kind: 'release', targetId }`。
- 分けられるのは、質点と動ける長方形の剛体。長方形は縦に切れ、`ratio` は右側の割合になる。

### 万有引力

重さのある物どうしがすべて引き合う。円軌道の速さは √(G·M/r)。

```ts example
world({
  particles: [
    pt('star', 0, 0, { mass: 40, isFixed: true, color: AMBER, radius: 18 }),
    pt('planet', 1.5, 0, { vy: Math.sqrt(40 / 1.5), mass: 0.01, radius: 7 }),
  ],
  settings: { gravityEnabled: false, universalGravitationEnabled: true, G: 1, maxTrailLength: 200 },
})
```

### 座標系

```ts example
world({
  particles: [pt('ball', 0, 0, { vx: 0.4 })],
  settings: { gravityEnabled: false, maxTrailLength: 400, frame: rotatingFrame(0.9) },
})
```

加速する系は `frame: { ...createFieldSettings().frame, kind: 'accelerating', accelX: 3, accelY: 0 }`。
位置も速度も、**選んだ座標系の中で見た値**を書く。

### シリンダーの気体

`cylinder` が、筒とピストン（id は `<筒の id>_piston`）を作る。両方を `world` に渡す。

```ts example
(() => {
  const { cylinder: c, piston } = cylinder('c1', 0, -0.9, {
    gas: 0.6, // 始めの気体の長さ (m)
    mass: 10, // ピストンの質量。圧力を書かなければ、つり合う圧力になる
    length: 1.6,
    chambers: [{ temperature: 300, heaterPower: 100 }],
  });
  return world({
    cylinders: [c],
    bodies: [piston, body('weight', { kind: 'rect', width: 0.3, height: 0.2 }, 0, 0.5, { mass: 20 })],
    events: [
      { id: 'off', trigger: { kind: 'time', time: 4 }, action: { kind: 'heater', cylinderId: 'c1', chamber: 0, power: 0 } },
    ],
  });
})()
```

| 項目 | はたらき |
|---|---|
| `gas`, `mass`, `pressure` | 始めの気体の長さ (m)、ピストンの質量 (kg)、始めの圧力 (Pa) |
| `angle` | 底から口への向き。標準は上向き（`90 * DEG`）、右向きなら 0 |
| `length`, `width` | 筒の長さと、図の上での幅 (m)。状態を中に書くには、幅 0.8 くらいが要る |
| `area` | 断面積 (m²)。標準は 0.01。**体積と力はこれで決まり、`width` とは関係しない** |
| `outsidePressure` | 外の気圧 (Pa)。標準は 1e5、真空なら 0 |
| `damping` | ピストンの揺れを鎮める抵抗 (N·s/m)。標準は 100。振動を見せるなら 0 |
| `minStop`, `maxStop` | ストッパー。そこで止まったときの、底側の気体の長さ (m) |
| `isClosed` | 口も閉じて、ピストンで仕切った 2 室にする。`chambers` は底側から順に 2 つ書ける |
| `partitionConductance` | 2 室のあいだで、ピストンの熱の通しやすさ (W/K)。標準は 0 |
| `piston` | ピストンの剛体の設定。`{ motionType: 'static' }` なら定積 |
| `chambers` | 部屋ごとの `temperature` (K)、`amount` (mol。省けば圧力から決まる)、`freedom`（単原子 3、二原子 5）、`heaterPower` (W)、`bath` |

`bath` は熱源。書かなければ断熱、`{ temperature }` なら等温、`{ temperature, conductance }` なら温度の差に比例して熱が移る。`coolingTemperature` を足すと、気体が縮むあいだだけ、その温度の熱源に替わる。クランクで車輪を回す熱機関に使う。

ピストンを決まった順に動かす熱機関は、`withCycle` で作る。

```ts example
(() => {
  const { cylinder: c, piston } = withCycle(cylinder('c1', 0, -0.9, { gas: 0.3, length: 1.3 }), {
    kind: 'carnot',
    high: 450, // 高いほうと低いほうの温度 (K)。rectangle と triangle では圧力 (Pa)
    low: 300,
    minVolume: 0.003, // m³
    maxVolume: 0.009,
    period: 8, // 1 周の時間 (s)
  });
  return world({ cylinders: [c], bodies: [piston] });
})()
```

`kind` は `'rectangle'`（定積・定圧）、`'triangle'`（定積・直線・定圧）、`'carnot'`、`'stirling'`（等温・定積）、`'otto'`（断熱・定積）。体積の範囲が狭すぎると、`carnot` と `otto` は 1 周できずに止まる。

### コックでつないだ気体

部屋は、底から数えた番号（0 から）で書く。`cylinder` の筒も `vessel` の容器も、同じようにつなげる。

```ts example
world({
  cylinders: [
    vessel('c1', -1.7, 0, { length: 1, pressure: 3e5, gas: { temperature: 400 } }),
    vessel('c2', 0.5, 0, { length: 1.2, pressure: 0 }), // 0 なら真空
  ],
  gasPipes: [pipe('p1', ['c1', 0], ['c2', 0])],
  events: [{ id: 'open', trigger: { kind: 'time', time: 2 }, action: { kind: 'valve', pipeId: 'p1', isOpen: true } }],
})
```

`pipe` には、`isOpen`、気体の通りやすさ `conductance` (mol/(s·Pa)、標準は 2e-6)、温度がならされる速さ `mixingRate` (1/s、標準は 1) を書ける。温度を別々に保つ容器では、`mixingRate` を 0 にする。`withCycle` を付けた気体とは、行き来しない。

### 物体の温度と熱

剛体に `heat` を書くと、温度を持つ。摩擦や衝突で減ったエネルギーで温まり、触れた剛体どうしで熱が移る。質点は温度を持たない。

```ts example
world({
  bodies: [
    // 滑って止まる鉛。比熱 (J/(kg·K)) を書かなければ、鉄の 450
    body('b1', { kind: 'rect', width: 0.7, height: 0.5 }, -2.4, -0.21, {
      mass: 2,
      vx: 6,
      restitution: 0,
      heat: createBodyHeat({ temperature: 300, specificHeat: 130 }),
    }),
    // 温度の変わらない熱源
    body('b2', { kind: 'rect', width: 0.6, height: 0.6 }, 0, 1.2, {
      motionType: 'static',
      heat: createBodyHeat({ temperature: 400, isReservoir: true }),
    }),
    floorBody(-0.6, 14, 0.5),
  ],
  heatLinks: [heatLink('h1', 'b2', 'b1', 5)], // W/K
})
```

`createBodyHeat` には、ほかに `conductance`（触れた所の熱の通しやすさ、W/K。0 なら触れても移らない）、`heaterPower` (W)、`surroundings: { temperature, conductance }`（まわりへ逃げる熱）を書ける。動かないように固定した剛体も、`mass` × 比熱の熱容量を持つ。鉛 1 kg を 1 K 温めるのに 130 J 要るので、摩擦で上がる温度は、ふつう 1 K より小さい。

### 気体の箱（粒子）

箱を作ってから、`addGasParticles(ワールド, 箱, 個数, 温度 kT)` で粒子を詰める。粒子は同じ速さで始まり、箱の中ではいつも弾性衝突する。

```ts example
(() => {
  const box = createGasBox('gas', -1.5, -0.8, 3, 2); // 左下の x, y, 幅, 高さ
  const w = gasWorld([box]); // 重力のない、箱だけの世界。ほかの物も置くなら world({ gasBoxes: [box], … })
  addGasParticles(w, box, 100, 0.5); // 最大 200 個。5 つ目に { mass, radius, color } を渡すと別の種類になる
  box.targetWidth = 2; // 右の壁を動かすとき
  box.pistonSpeed = 0.2;
  // box.wallTemperature = 1; // 壁を一定の温度に保つとき
  return w;
})()
```

### 分子間力

設定の `molecularForceEnabled` を `true` にすると、質点どうしが引き合い、触れ合うほど近づくと反発する。箱の粒子にも、箱の外の質点にも働く。質点どうしの衝突は、代わりに反発する力が受け持つ。

```ts example
(() => {
  const box = createGasBox('gas', -1.3, -0.9, 2.6, 1.8);
  const w = gasWorld([box], { molecularForceEnabled: true, molecularEnergy: 0.2, maxTrailLength: 0 }); // 強さ ε (J)
  addGasParticles(w, box, 80, 0.14, { mass: 0.1, radius: 7, color: INKS.blue });
  box.wallTemperature = 0.05;
  return w;
})()
```

- 触れ合う距離 σ は、2 個の半径の和。いちばん安定な間隔は、その 1.12 倍。結晶に並べるときは、この間隔にする。
- 状態は、温度と強さの比 kT/ε で決まる。およそ 0.4 より低いと固体、0.5 くらいまでが液体、それより高いと気体になる。
- 強くするほど、粒子が軽く小さいほど、速く動いて計算が重くなる。質量 0.1、半径 7、`molecularEnergy` 0.2 で 100 個くらいまでが目安。

### 弦と気柱の波

物体とは別に計算する波。力もエネルギーもやりとりしない。

```ts example
world({
  waveLines: [
    createWaveLine('string', -2, 0.6, 4, {
      speed: 2,
      damping: 0.1, // 波が弱まる割合 (1/s)
      source: { amplitude: 0.08, frequency: 0.5 }, // 左端を揺らし続ける
      showEnvelope: true, // 揺れの幅と節を描く
    }),
    createWaveLine('pulse', -2, -0.6, 4, {
      right: 'free',
      pulses: [{ shape: 'hump', center: 1, width: 0.8, amplitude: 0.35, direction: 'right' }],
    }),
  ],
})
```

- `createWaveLine(id, 左端の x, y, 長さ, …)`。標準は、速さ 1 m/s、両端とも固定端の弦。気柱は `kind: 'pipe'`。
- 端 `left` `right` は、`'fixed'`（固定端・閉じた端）、`'free'`（自由端・開いた端）、`'absorbing'`（波が戻らない）。
- 共鳴する振動数は、両端が同じなら v/2L の整数倍、違えば v/4L の奇数倍。
- **`damping` が 0 のまま共鳴させると、揺れが大きくなり続ける。** 落ち着いたときの振幅は、およそ「波源の振幅 × v ÷ (damping × L)」で、落ち着くまでに 2 ÷ damping 秒ほどかかる。
- `joint: { position: 0.5, speed: 0.5 }` で途中から速さを変える。`position` は長さに対する割合。
- `showParts: true` で、右へ進む波と左へ進む波を分けて描く。

### 水面を広がる波

```ts example
world({
  waveTanks: [
    createWaveTank('tank', -2.2, -1.5, 4.4, 3, {
      sources: [
        createWaveSource('point', -1.6, 0.5, { frequency: 3 }), // 円形の波
        createWaveSource('line', -1.9, -0.8, { kind: 'line', length: 1, frequency: 3 }), // まっすぐな波
      ],
      regions: [createWaveRegion('shallow', 0.8, -0.8, { kind: 'circle', radius: 0.4 }, 0.5)], // 中での速さ 0.5
      observers: [createWaveObserver('o', 1, 0.5, { vx: -0.1 })],
      screenX: 1.7, // 波の強さを測るスクリーン
    }),
  ],
  walls: [wall('w', -0.5, 0.2, -0.5, 1.5)],
})
```

- `createWaveTank(id, 左下の x, y, 幅, 高さ, …)`。標準は、速さ 1 m/s で、端から波が出ていく。`openX: false` で左右の端、`openY: false` で上下の端が反射する。
- 障害物は、`walls`、曲線の台、`motionType: 'static'` の剛体。すき間は、壁を分けて作る。
- 波源と観測点は、`vx` `vy` で動く。水面の外へ出ると、波も記録も止まる。
- 波源の `amplitude` は、点なら 1 波長離れた所、線なら出ていく波の高さ。`angle` は線の向きで、標準は縦。
- **波長（速さ ÷ 振動数）は、水面の長い辺の 1/32 より長くする。** 短いと、波が遅れて伝わる。浅い所の中の波長にも注意する。
- 障害物の先で波が薄く見えるときは、`contrast` で色を濃くする。

気体の箱やシリンダー、温度を考える剛体、分子間力、波のあるプリセットを開くと、「解析」タブが自動で開く。

## 設定（`settings`）

標準から変えるものだけを書きます。

| 設定 | 標準 | 意味 |
|---|---|---|
| `gravityEnabled`, `gravityY` | `true`, 9.8 | 下向きの重力 (m/s²)。値は正で書く |
| `airDrag` | 0 | 速度に比例する抵抗 |
| `quadraticDrag` | 0 | 速度の 2 乗に比例する抵抗 (kg/m) |
| `molecularForceEnabled`, `molecularEnergy` | `false`, `0.2` | 質点どうしの分子間力と、その強さ ε (J) |
| `particleCollisionsEnabled` | `false` | **質点どうし**をぶつける |
| `particleRestitution` | 0.9 | 質点の反発係数（質点どうし・質点と剛体）。1 で完全弾性 |
| `particleFriction` | 0.05 | 質点の摩擦係数（同上） |
| `universalGravitationEnabled`, `G` | `false`, 1 | 万有引力 |
| `electricFieldX`, `electricFieldY`, `magneticField` | 0 | 電場 (V/m) と磁場 (T) |
| `coulombEnabled`, `coulombK` | `true`, 5 | 電荷どうしの力 |
| `wireK` | 0.5 | 紙面に垂直な電流どうしの力の定数 (N/A²) |
| `frame` | 慣性系 | 座標系 |
| `maxTrailLength` | 220 | 軌跡の長さ。1 秒で 60 点。0 で消える |
| `substeps` | 20 | 1 フレームの計算の細かさ。速い動きや硬いばねで 24〜60 |

## 見た目

- 色は `INKS` の名前か、短い別名を使う。**色コードを直接書かない。**

  | 別名 | 元の名前 | 使いどころ |
  |---|---|---|
  | `SKY` `PINK` `GREEN` `AMBER` `VIOLET` `ROSE` | `blue` `magenta` `green` `ochre` `purple` `brown` | 物体。この順で `COLORS[0]`〜`COLORS[5]` |
  | `SLATE` `PALE` | `slate` `silver` | 床・壁・目立たせない物 |
  | — | `INKS.positive` `INKS.negative` | 正と負の電荷 |

- 7 個以上を見分けるときは `hueInk(色相)`（0〜360）。
- **見てほしい物に色を付け、脇役は `SLATE` か `PALE` にする。** 説明文で色を呼ぶなら、図の色と合わせる。
- 軌跡が主役でないプリセットは、`maxTrailLength` を 0〜60 にする。
- 比べるプリセットは、違う条件を 1 つだけにして、ほかはそろえる。

## 間違えやすいところ

- **反発と摩擦は、組み合わせで決まる。** 剛体と剛体・壁・曲線の台では、反発は**大きいほう**、摩擦は**2 つの積の平方根**。片方の摩擦が 0 なら、まったく効かない。
- **質点と壁・曲線の台では、壁側の反発と摩擦だけ**が使われる。`particleRestitution` は効かない。
- **質点と剛体は、いつでもぶつかる。** `particleCollisionsEnabled` が切り替えるのは質点どうしだけ。`pin` も剛体に当たるので、剛体を留めるときは `pin` ではなく `hinge` を使う。
- **つないだ物どうしもぶつかる。** 棒や紐の端は剛体の縁に付け、相手とのあいだを空ける。回転軸でつないだ剛体には `noCollide: true` を付ける。
- **最初から重ねない。** めり込んだ状態で始めると、押し出されて飛び出す。坂の上には、面に垂直な向きに半径（剛体なら厚みの半分）だけ浮かせて置く。
- **摩擦で坂に止まっている物も、ごくゆっくりずれる**（20° の坂で 1 秒に約 3 mm）。長いあいだ完全に止めておきたい物は `static` にする。
- **硬いばねは発散する。** √(k/m) ÷ (60 × `substeps`) が 0.1 を超えるなら、`substeps` を増やすか k を下げる。
- **剛体を増やしすぎない。** 剛体は 20 個、質点は 150 個くらいまでが目安。
- **棒でつないだ物が壁や床に何度も当たると、エネルギーがずれやすい。** そういう動きを主役にしない。

## 確認

```bash
npm run build   # 型チェックとビルド。エラーが出ないこと
npm run dev     # 画面で見る。上の目次から名前で探せる
```

- [ ] 目次の、思った分類に出ている（見出しが閉じていたら、押して開く）
- [ ] 最初の 10 秒ほどで、説明文に書いたことが実際に起きる
- [ ] 1 分ほど動かしても、物が飛び散ったり、画面の外へ消えたりしない
- [ ] 「最初に戻す」で、まったく同じ動きになる
- [ ] 摩擦や抵抗のないプリセットでは、「解析」タブのエネルギーが「一定」のまま。「計算の誤差」が目立つなら `substeps` を増やす
- [ ] 説明文に数値や比（「2 倍」「45°」など）を書いたなら、画面の値で確かめた

`main` に push すると、そのまま公開サイトに反映されます。

## 新しい分類を作る

ファイルの `category` に新しい名前を書くだけで、目次に見出しが増えます。

分類は、プリセットが 3 つ以上たまる見込みがあるときだけ作ります。

## 実例: 摩擦の大きさくらべ

剛体・壁・置き方の計算を含む、ひととおりの例です。

```ts example
// src/engine/presetGallery/11-friction.ts
import { AMBER, body, DEG, definePresets, PINK, SKY, wall, world } from '../presetKit';
import type { WorldState } from '../types';

export default definePresets({
  field: '力学',
  category: '剛体・積み木',
  presets: [
    {
      id: 'friction-slope',
      name: '摩擦の大きさくらべ',
      description: '傾き 20° の坂に、摩擦係数だけが違う 3 つの箱を置きました。tan 20° ≒ 0.36 より小さい 0.1 と 0.3 の箱は滑り落ち、0.5 の青い箱はその場に残ります。',
      build: frictionSlope,
    },
  ],
});

function frictionSlope(): WorldState {
  const tilt = 20 * DEG;
  const top = { x: -2, y: 1 };
  const length = 3.2;
  const size = 0.3;
  // 坂に沿って s 進んだ所に、面から厚みの半分だけ浮かせて置く
  const onSlope = (s: number) => ({
    x: top.x + s * Math.cos(tilt) + (size / 2 + 0.001) * Math.sin(tilt),
    y: top.y - s * Math.sin(tilt) + (size / 2 + 0.001) * Math.cos(tilt),
  });
  const end = { x: top.x + length * Math.cos(tilt), y: top.y - length * Math.sin(tilt) };
  // 坂の摩擦を 1 にしたので、箱の摩擦を μ² にすると、組み合わせた値が μ になる
  const box = (id: string, s: number, mu: number, color: string) => {
    const { x, y } = onSlope(s);
    return body(id, { kind: 'rect', width: size, height: size }, x, y, {
      angle: -tilt,
      restitution: 0,
      friction: mu * mu,
      color,
    });
  };
  return world({
    bodies: [box('rough', 0.4, 0.5, SKY), box('middle', 1, 0.3, PINK), box('smooth', 1.6, 0.1, AMBER)],
    walls: [
      wall('slope', top.x, top.y, end.x, end.y, 0, 1),
      wall('floor', end.x, end.y, 2.4, end.y, 0, 1),
      wall('stop', 2.4, end.y, 2.4, end.y + 0.6, 0, 0),
    ],
    settings: { maxTrailLength: 0 },
  });
}
```

ほかの書き方は、`presetGallery/` の近い分類のファイルが手本になります。
