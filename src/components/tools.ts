import type { FrameKind } from '../engine/types';

export type ToolType =
  | 'select'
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
  | 'thruster'
  | 'wall'
  | 'curve'
  | 'charge-positive'
  | 'charge-negative'
  | 'charge-fixed-positive'
  | 'charge-fixed-negative'
  | 'electric-field'
  | 'magnetic-field'
  | 'delete';

export interface ToolMeta {
  id: ToolType;
  /** パレットに表示する短い名前 */
  label: string;
  /** ラベル前に置く記号（形のイメージ） */
  glyph: string;
  /** キャンバス下部に表示する操作説明 */
  hint: string;
}

export interface ToolGroup {
  title: string;
  tools: ToolMeta[];
}

/** 物理の分野。パレットの大見出しになる */
export interface ToolField {
  title: string;
  /** 大見出しの色 (Tailwind のクラス) */
  accent: string;
  groups: ToolGroup[];
}

/** どの分野でも使う操作 */
const COMMON_GROUPS: ToolGroup[] = [
  {
    title: '操作',
    tools: [
      {
        id: 'select',
        label: '選択',
        glyph: '↖',
        hint: 'ドラッグで移動・クリックで詳細設定 ／ 停止中は Shift・右ドラッグで剛体を回転',
      },
      {
        id: 'delete',
        label: '削除',
        glyph: '✕',
        hint: 'クリックした要素（質点・剛体・拘束・駆動・壁・曲線）を削除',
      },
    ],
  },
];

const MECHANICS_GROUPS: ToolGroup[] = [
  {
    title: '質点',
    tools: [
      { id: 'particle', label: '質点', glyph: '●', hint: 'クリックで自由に動く質点を配置' },
      { id: 'fixed', label: '固定点', glyph: '⊗', hint: 'クリックで固定ピンを配置' },
    ],
  },
  {
    title: '剛体',
    tools: [
      { id: 'body-circle', label: '円盤', glyph: '◯', hint: 'クリックで円形の剛体を配置' },
      { id: 'body-rect', label: '長方形', glyph: '▭', hint: 'クリックで長方形の剛体（台・壁・ブロック）を配置' },
      { id: 'body-right-triangle', label: '直角△', glyph: '◺', hint: 'クリックで直角三角形の剛体（三角台）を配置' },
      { id: 'body-equilateral-triangle', label: '正△', glyph: '△', hint: 'クリックで正三角形の剛体を配置' },
    ],
  },
  {
    title: '接続',
    tools: [
      { id: 'spring', label: 'バネ', glyph: '〰', hint: '質点・剛体の A から B へドラッグしてバネを接続（剛体は触れた点に固定、中心付近は重心に吸着）' },
      { id: 'rod', label: '棒', glyph: '━', hint: '質点・剛体の A から B へドラッグして剛体棒を接続（剛体は触れた点に固定、中心付近は重心に吸着）' },
      { id: 'rope', label: '紐', glyph: '⌒', hint: '質点・剛体の A から B へドラッグしてたるむ紐を接続（剛体は触れた点に固定、中心付近は重心に吸着）' },
      { id: 'pulley', label: '滑車', glyph: '⊙', hint: '端点 A → 滑車軸 P → 端点 B の順に 3 点クリックで滑車を作成（質点・剛体のどちらにも付けられます）' },
      { id: 'hinge', label: '回転軸', glyph: '⊕', hint: '剛体をクリックで背景にピン留め ／ 別の剛体へドラッグで剛体同士をピン連結' },
      { id: 'torsion', label: 'ねじりばね', glyph: '∡', hint: '腕 A → 支点 C → 腕 B の順に 3 点クリックで角度バネを作成' },
    ],
  },
  {
    title: '駆動',
    tools: [
      { id: 'thruster', label: 'スラスター', glyph: '➤', hint: '質点または剛体の上から推力の向きへドラッグしてスラスターを装着' },
    ],
  },
  {
    title: '地形',
    tools: [
      { id: 'wall', label: '直線壁', glyph: '╱', hint: 'ドラッグで直線の壁・スロープを配置' },
      {
        id: 'curve',
        label: '曲線/レール',
        glyph: '◡',
        hint: '上部で曲線の種類を選び、クリックで台・レールを配置（サイクロイド・放物線・円弧・サイン波・懸垂線）',
      },
    ],
  },
];

const ELECTROMAGNETISM_GROUPS: ToolGroup[] = [
  {
    title: '電荷',
    tools: [
      { id: 'charge-positive', label: '正電荷', glyph: '⊕', hint: 'クリックで自由に動く正電荷 (+1 C) を配置' },
      { id: 'charge-negative', label: '負電荷', glyph: '⊖', hint: 'クリックで自由に動く負電荷 (−1 C) を配置' },
      { id: 'charge-fixed-positive', label: '固定＋', glyph: '⊞', hint: 'クリックで動かない正電荷 (+1 C) を配置' },
      { id: 'charge-fixed-negative', label: '固定−', glyph: '⊟', hint: 'クリックで動かない負電荷 (−1 C) を配置' },
    ],
  },
  {
    title: '場',
    tools: [
      {
        id: 'electric-field',
        label: '電場',
        glyph: '⇉',
        hint: 'ドラッグした向きと長さで一様な電場 E を設定 ／ クリックだけで解除',
      },
      {
        id: 'magnetic-field',
        label: '磁場',
        glyph: '⊙',
        hint: '上へドラッグで手前向き ⊙、下へドラッグで奥向き ⊗ の一様な磁場 B を設定 ／ クリックだけで解除',
      },
    ],
  },
];

export const TOOL_FIELDS: ToolField[] = [
  { title: '力学', accent: 'text-sky-300', groups: MECHANICS_GROUPS },
  { title: '電磁気学', accent: 'text-amber-300', groups: ELECTROMAGNETISM_GROUPS },
];

export const COMMON_TOOL_GROUPS = COMMON_GROUPS;

/** 座標系の選択肢。ツールではなくワールドの設定を切り替える */
export const FRAME_OPTIONS: { kind: FrameKind; label: string; glyph: string; hint: string }[] = [
  {
    kind: 'inertial',
    label: '慣性系',
    glyph: '┼',
    hint: '静止または等速直線運動する座標系。見かけの力は現れない',
  },
  {
    kind: 'rotating',
    label: '回転系',
    glyph: '↻',
    hint: '原点のまわりに角速度 Ω で回る座標系。遠心力とコリオリ力が現れる',
  },
  {
    kind: 'accelerating',
    label: '加速系',
    glyph: '⇥',
    hint: '加速度 A で並進する座標系（発進する電車など）。慣性力 −mA が現れる',
  },
];

const TOOL_MAP = new Map<ToolType, ToolMeta>(
  [...COMMON_GROUPS, ...TOOL_FIELDS.flatMap((field) => field.groups)]
    .flatMap((g) => g.tools)
    .map((t) => [t.id, t])
);

export function getToolMeta(id: ToolType): ToolMeta {
  return TOOL_MAP.get(id)!;
}
