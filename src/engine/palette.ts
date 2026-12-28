import type { WorldState } from './types';

/** 方眼紙の白地に置いて見分けやすい、印刷インクふうの色 */
export const INKS = {
  blue: '#1273b5',
  magenta: '#c2367c',
  green: '#1c8a5a',
  ochre: '#b87a00',
  purple: '#6a4c93',
  brown: '#a4532a',
  slate: '#5f6b70',
  steel: '#7d888c',
  silver: '#9aa5a8',
  charcoal: '#3a4246',
  positive: '#c8372b',
  negative: '#2563b0',
};

/** たくさん並ぶ物体を色相で見分けるときの色。白地でも沈まない明るさにそろえる */
export const hueInk = (hue: number) => `hsl(${hue}, 70%, 40%)`;

/** 新しく置く物体に順番に付ける色 */
export const OBJECT_COLORS = [
  INKS.blue,
  INKS.magenta,
  INKS.green,
  INKS.ochre,
  INKS.purple,
  INKS.brown,
];

/** 暗い背景だったころの色 → いまの色 */
const LEGACY_COLORS: Record<string, string> = {
  '#38bdf8': INKS.blue,
  '#f472b6': INKS.magenta,
  '#34d399': INKS.green,
  '#fbbf24': INKS.ochre,
  '#fde047': INKS.ochre,
  '#a78bfa': INKS.purple,
  '#fb7185': INKS.brown,
  '#64748b': INKS.slate,
  '#94a3b8': INKS.steel,
  '#cbd5e1': INKS.silver,
  '#f8fafc': INKS.charcoal,
  '#f87171': INKS.positive,
  '#60a5fa': INKS.negative,
};

/** 暗い背景向けの色で保存されたワールドを、いまの配色に置き換える */
export function convertLegacyColors(world: WorldState): void {
  for (const item of [...world.particles, ...world.bodies, ...world.walls, ...world.curves]) {
    const hue = /^hsl\(([\d.]+),/.exec(item.color);
    item.color = hue
      ? hueInk(Number(hue[1]))
      : (LEGACY_COLORS[item.color.toLowerCase()] ?? item.color);
  }
}
