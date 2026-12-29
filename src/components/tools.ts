import type { FrameKind, PartKind } from '../engine/types';

/** 回路の部品を置くツール */
export type PartTool = `part-${PartKind}`;

export type ToolType =
  | PartTool
  | 'select'
  | 'velocity'
  | 'particle'
  | 'fixed'
  | 'body-circle'
  | 'body-rect'
  | 'body-right-triangle'
  | 'body-equilateral-triangle'
  | 'spring'
  | 'rod'
  | 'rope'
  | 'pulley'
  | 'torsion'
  | 'hinge'
  | 'slider'
  | 'gear'
  | 'thruster'
  | 'wall'
  | 'curve'
  | 'charge-positive'
  | 'charge-negative'
  | 'charge-fixed-positive'
  | 'charge-fixed-negative'
  | 'electric-field'
  | 'magnetic-field'
  | 'field-region'
  | 'wire-out'
  | 'wire-in'
  | 'coil'
  | 'bar'
  | 'loop'
  | 'circuit'
  | 'gas-box'
  | 'cylinder'
  | 'cylinder-closed'
  | 'vessel'
  | 'pipe'
  | 'heat-link'
  | 'wave-string'
  | 'wave-pipe'
  | 'wave-tank'
  | 'wave-source'
  | 'wave-region'
  | 'wave-observer'
  | 'delete';

export interface ToolMeta {
  id: ToolType;
  /** パレットに表示する短い名前 */
  label: string;
  /** キャンバスの下に表示する操作説明 */
  hint: string;
}

export interface ToolGroup {
  title: string;
  tools: ToolMeta[];
}

/** 物理の分野。パレットの大見出しになる */
export interface ToolField {
  title: string;
  groups: ToolGroup[];
}

/** どの分野でも使う操作 */
export const COMMON_TOOLS: ToolMeta[] = [
  {
    id: 'select',
    label: '選択',
    hint: 'ドラッグで移動、クリックで設定。停止中は Shift を押しながらドラッグすると剛体が回る',
  },
  {
    id: 'velocity',
    label: '速度',
    hint: '物体から進ませたい向きへドラッグ。矢印の長さが速さになる。クリックだけなら止まる',
  },
  {
    id: 'delete',
    label: '削除',
    hint: 'クリックしたものを消す',
  },
];

const MECHANICS_GROUPS: ToolGroup[] = [
  {
    title: '質点',
    tools: [
      { id: 'particle', label: '質点', hint: 'クリックで自由に動く質点を配置' },
      { id: 'fixed', label: '固定点', hint: 'クリックで固定ピンを配置' },
    ],
  },
  {
    title: '剛体',
    tools: [
      { id: 'body-circle', label: '円盤', hint: 'クリックで円形の剛体を配置' },
      { id: 'body-rect', label: '長方形', hint: 'クリックで長方形の剛体（台・壁・ブロック）を配置' },
      { id: 'body-right-triangle', label: '直角△', hint: 'クリックで直角三角形の剛体（三角台）を配置' },
      { id: 'body-equilateral-triangle', label: '正△', hint: 'クリックで正三角形の剛体を配置' },
    ],
  },
  {
    title: '接続と拘束',
    tools: [
      { id: 'spring', label: 'バネ', hint: '質点・剛体の A から B へドラッグしてバネを接続（剛体は触れた点に固定、中心付近は重心に吸着）' },
      { id: 'rod', label: '棒', hint: '質点・剛体の A から B へドラッグして剛体棒を接続（剛体は触れた点に固定、中心付近は重心に吸着）' },
      { id: 'rope', label: '紐', hint: '質点・剛体の A から B へドラッグしてたるむ紐を接続（剛体は触れた点に固定、中心付近は重心に吸着）' },
      { id: 'pulley', label: '滑車', hint: '端点 A → 滑車軸 P → 端点 B の順に 3 点クリックで滑車を作成（質点・剛体のどちらにも付けられます）' },
      { id: 'hinge', label: '回転軸', hint: '剛体をクリックで背景にピン留め。別の剛体へドラッグで剛体同士をピン連結' },
      { id: 'slider', label: 'スライダー', hint: '質点・剛体から動かしたい向きへドラッグ。その直線の上だけを動くようになる（クリックだけなら水平）' },
      { id: 'gear', label: '歯車', hint: '円盤から別の円盤へドラッグして回転を連動。接していれば歯車、離れていればベルトになる' },
      { id: 'torsion', label: 'ねじりばね', hint: '腕 A → 支点 C → 腕 B の順に 3 点クリックで角度バネを作成' },
    ],
  },
  {
    title: '駆動',
    tools: [
      { id: 'thruster', label: 'スラスター', hint: '質点または剛体の上から推力の向きへドラッグしてスラスターを装着' },
    ],
  },
  {
    title: '地形',
    tools: [
      { id: 'wall', label: '直線壁', hint: 'ドラッグで直線の壁・スロープを配置' },
      {
        id: 'curve',
        label: '曲線',
        hint: '上部で曲線の種類を選び、クリックで台・レールを配置（サイクロイド・放物線・円弧・サイン波・懸垂線）',
      },
    ],
  },
];

const partTool = (kind: PartKind, label: string, note?: string): ToolMeta => ({
  id: `part-${kind}`,
  label,
  hint: `ドラッグで方眼の 2 点を結ぶ。端が重なった部品どうしがつながる${note ? `。${note}` : ''}`,
});

const ELECTROMAGNETISM_GROUPS: ToolGroup[] = [
  {
    title: '電荷',
    tools: [
      { id: 'charge-positive', label: '正電荷', hint: 'クリックで自由に動く正電荷 (+1 C) を配置' },
      { id: 'charge-negative', label: '負電荷', hint: 'クリックで自由に動く負電荷 (−1 C) を配置' },
      { id: 'charge-fixed-positive', label: '固定＋', hint: 'クリックで動かない正電荷 (+1 C) を配置' },
      { id: 'charge-fixed-negative', label: '固定−', hint: 'クリックで動かない負電荷 (−1 C) を配置' },
    ],
  },
  {
    title: '場',
    tools: [
      {
        id: 'electric-field',
        label: '電場',
        hint: 'ドラッグした向きと長さで一様な電場 E を設定。クリックだけで解除',
      },
      {
        id: 'magnetic-field',
        label: '磁場',
        hint: '上へドラッグで手前向き ⊙、下へドラッグで奥向き ⊗ の一様な磁場 B を設定。クリックだけで解除',
      },
      {
        id: 'field-region',
        label: '区切った場',
        hint: 'ドラッグした範囲だけに磁場をかける。電場への変更や円形への変更は「設定」で行う',
      },
    ],
  },
  {
    title: '電流',
    tools: [
      { id: 'wire-out', label: '電流(手前)', hint: 'クリックで、紙面から手前向きに 1 A が流れる導線を配置' },
      { id: 'wire-in', label: '電流(奥)', hint: 'クリックで、紙面の奥向きに 1 A が流れる導線を配置' },
    ],
  },
  {
    title: '回路',
    tools: [
      {
        id: 'coil',
        label: 'コイル',
        hint: '物体から動く向きへドラッグしてコイルを巻き、回路につなぐ。回路図の上で放すと、その回路に直列につながる',
      },
      {
        id: 'bar',
        label: '導体棒',
        hint: '物体から動く向きへドラッグして導体棒を付け、回路につなぐ。回路図の上で放すと、その回路に直列につながる',
      },
      {
        id: 'loop',
        label: '四角コイル',
        hint: 'クリックで、剛体のふちを一周する四角いコイルを配置。磁場に出入りすると電流が流れる',
      },
      { id: 'circuit', label: '回路', hint: 'クリックで抵抗・コイル・コンデンサー・電源の回路を配置' },
    ],
  },
  {
    title: '回路の部品（枝分かれできる）',
    tools: [
      partTool('wire', '導線'),
      partTool('battery', '電池', 'ドラッグした先が正極になる'),
      partTool('ac', '交流電源'),
      partTool('resistor', '抵抗'),
      partTool('capacitor', 'コンデンサ'),
      partTool('inductor', 'コイル'),
      partTool('switch', 'スイッチ'),
      partTool('bulb', '電球'),
      partTool('diode', 'ダイオード', '電流は、ドラッグした向きにだけ流れる'),
      partTool('ammeter', '電流計', '測りたい部品と直列につなぐ'),
      partTool('voltmeter', '電圧計', '測りたい部品と並列につなぐ'),
      partTool('conductor', '動く導線', '近くの物体に導体棒が付き、物体がなければ質点ごと置く'),
    ],
  },
];

const STATISTICS_GROUPS: ToolGroup[] = [
  {
    title: '気体の圧力・熱・仕事',
    tools: [
      {
        id: 'cylinder',
        label: 'シリンダー',
        hint: '底から口の向きへドラッグして、ピストン付きの筒を置く。クリックだけなら縦向き。おもりを載せたり、ばねや棒をつないだりできる',
      },
      {
        id: 'cylinder-closed',
        label: '2 室の容器',
        hint: '端から端までドラッグして、動く仕切りで 2 つに分けた容器を置く。クリックだけなら横向き',
      },
      {
        id: 'vessel',
        label: '容器',
        hint: '端から端までドラッグして、体積の変わらない容器を置く。クリックだけなら横向き',
      },
      {
        id: 'pipe',
        label: 'コック',
        hint: '気体から別の気体へドラッグして、コックの付いた管でつなぐ。始めは閉じている。開閉は「設定」で行う',
      },
    ],
  },
  {
    title: '物体の温度と熱',
    tools: [
      {
        id: 'heat-link',
        label: '熱の通り道',
        hint: '剛体か気体から、別の剛体か気体へドラッグして、熱が伝わるようにつなぐ。つないだ剛体は温度を持つ',
      },
    ],
  },
  {
    title: '気体の分子',
    tools: [
      {
        id: 'gas-box',
        label: '気体の箱',
        hint: 'ドラッグした大きさの箱に、飛び回る粒子を詰める。クリックだけなら標準の大きさ',
      },
    ],
  },
];

const WAVE_GROUPS: ToolGroup[] = [
  {
    title: '弦と気柱',
    tools: [
      {
        id: 'wave-string',
        label: '弦',
        hint: '横へドラッグして、波が伝わる弦を張る。クリックだけなら標準の長さ。波の形と端の種類は「設定」で変える',
      },
      {
        id: 'wave-pipe',
        label: '気柱',
        hint: '横へドラッグして、音の波が伝わる管を置く。始めは左が開いた端、右が閉じた端',
      },
    ],
  },
  {
    title: '水面を広がる波',
    tools: [
      {
        id: 'wave-tank',
        label: '水面',
        hint: 'ドラッグした範囲を、波が伝わる水面にする。直線壁・台の曲線・固定した剛体が障害物になる',
      },
      {
        id: 'wave-source',
        label: '波源',
        hint: 'クリックで円形の波を出す点を配置。ドラッグすると、まっすぐな波を出す線になる',
      },
      {
        id: 'wave-region',
        label: '浅い所',
        hint: '水面の上をドラッグして、波が遅く伝わる範囲を置く。速さや形は「設定」で変える',
      },
      {
        id: 'wave-observer',
        label: '観測点',
        hint: 'クリックで、水面の高さを記録する点を配置。揺れと振動数が「解析」に出る',
      },
    ],
  },
];

export const TOOL_FIELDS: ToolField[] = [
  { title: '力学', groups: MECHANICS_GROUPS },
  { title: '電磁気学', groups: ELECTROMAGNETISM_GROUPS },
  { title: '熱・統計', groups: STATISTICS_GROUPS },
  { title: '波', groups: WAVE_GROUPS },
];

/** 座標系の選択肢。ツールではなくワールドの設定を切り替える */
export const FRAME_OPTIONS: { kind: FrameKind; label: string; hint: string }[] = [
  {
    kind: 'inertial',
    label: '慣性系',
    hint: '静止または等速直線運動する座標系。見かけの力は現れない',
  },
  {
    kind: 'rotating',
    label: '回転系',
    hint: '原点のまわりに角速度 Ω で回る座標系。遠心力とコリオリ力が現れる',
  },
  {
    kind: 'accelerating',
    label: '加速系',
    hint: '加速度 A で並進する座標系（発進する電車など）。慣性力 −mA が現れる',
  },
];

const TOOL_MAP = new Map<ToolType, ToolMeta>(
  [
    ...COMMON_TOOLS,
    ...TOOL_FIELDS.flatMap((field) => field.groups).flatMap((g) => g.tools),
  ].map((t) => [t.id, t])
);

export function getToolMeta(id: ToolType): ToolMeta {
  return TOOL_MAP.get(id)!;
}
