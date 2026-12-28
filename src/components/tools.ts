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

export const TOOL_GROUPS: ToolGroup[] = [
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

const TOOL_MAP = new Map<ToolType, ToolMeta>(
  TOOL_GROUPS.flatMap((g) => g.tools).map((t) => [t.id, t])
);

export function getToolMeta(id: ToolType): ToolMeta {
  return TOOL_MAP.get(id)!;
}
