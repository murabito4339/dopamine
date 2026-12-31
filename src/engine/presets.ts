import {
  PRESET_FIELD_TITLES,
  type PresetEntry,
  type PresetFieldTitle,
  type PresetFile,
} from './presetKit';
import type { WorldState } from './types';

/**
 * プリセットの目次。presetGallery/ にある .ts ファイルを、すべて自動で読み込む。
 * プリセットを足すときに、このファイルを変える必要はない。
 */
const files = import.meta.glob<PresetFile>('./presetGallery/**/*.ts', {
  eager: true,
  import: 'default',
});

export interface PresetMeta extends PresetEntry {
  category: string;
}

export interface PresetField {
  title: PresetFieldTitle;
  categories: string[];
}

/**
 * 分野の中の、小見出しの並び（教科書の単元の順）。
 * ここにない小見出しは、ファイル名の順で後ろに並ぶ
 */
const CATEGORY_ORDER: readonly string[] = [
  // 力学
  '等速・等加速度・落下',
  '曲線・放物運動',
  '力のつり合いと糸',
  '滑車',
  '摩擦と斜面',
  '仕事とエネルギー',
  '運動量と力積',
  '衝突・たくさんの玉',
  '動く台と小物体',
  '円運動',
  '単振動',
  'ばね・波',
  '振り子・カオス',
  '強制振動と非線形の振動',
  '宇宙・天体',
  '剛体のつり合い',
  '剛体の回転',
  '剛体・積み木',
  '紐・鎖・やわらかい物',
  '機械・からくり',
  '途中で切る・分かれる',
  '粒とたくさんの玉',
  '日常と遊び',
  // 電磁気学
  '電荷とクーロン力',
  '電場・電位・電気力線',
  '電場の中の荷電粒子',
  '磁場の中の荷電粒子',
  '荷電粒子の基本',
  '加速器・質量分析・検出',
  '直流回路',
  '枝分かれのある回路',
  '測定の回路',
  '電球・ダイオード',
  'コンデンサー',
  'コンデンサーと抵抗の回路',
  '電流がつくる磁場と力',
  '電流が磁場から受ける力',
  '回路',
  '電磁誘導（導体棒）',
  '電磁誘導（コイル）',
  '場の範囲と力線',
  '発電機とモーター',
  '自己誘導と相互誘導',
  '交流',
  '電気振動',
  '静電気と電気伝導',
  '身近な機器',
  '大学の電磁気',
  // 座標系
  '座標系の基本',
  '加速する乗り物の中',
  '回転する台の上',
  '宇宙ステーションと地球',
  '動く人から見る',
];

const orderOf = (category: string): number => {
  const index = CATEGORY_ORDER.indexOf(category);
  return index < 0 ? CATEGORY_ORDER.length : index;
};

function collectPresets(): { presets: PresetMeta[]; fields: PresetField[] } {
  const presets: PresetMeta[] = [];
  const fields: PresetField[] = PRESET_FIELD_TITLES.map((title) => ({ title, categories: [] }));
  const sources = new Map<string, string>();

  // ファイル名の順に並べる
  for (const path of Object.keys(files).sort()) {
    const file = files[path];
    const field = fields.find((f) => f.title === file?.field);
    if (!file || !field) {
      console.error(`${path}: definePresets(…) を export default していないので、読み飛ばしました`);
      continue;
    }
    if (!field.categories.includes(file.category)) field.categories.push(file.category);
    for (const entry of file.presets) {
      const other = sources.get(entry.id);
      if (other) {
        console.error(`${path}: id「${entry.id}」は ${other} と重なるので、読み飛ばしました`);
        continue;
      }
      sources.set(entry.id, path);
      presets.push({ ...entry, category: file.category });
    }
  }
  // 並べ替えは安定なので、一覧にない小見出しはファイル名の順のまま
  for (const field of fields) field.categories.sort((a, b) => orderOf(a) - orderOf(b));
  return { presets, fields: fields.filter((f) => f.categories.length > 0) };
}

const collected = collectPresets();

export const PRESETS: readonly PresetMeta[] = collected.presets;

/** 目次の見出し。左のツールと同じ分野分けにする */
export const PRESET_FIELDS: readonly PresetField[] = collected.fields;

/** 最初の状態を作る。見つからないときは、先頭のプリセットにする */
export function createPresetWorld(presetId: string): WorldState {
  const preset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0];
  // ファイルの中で使い回している配列を、動かしているあいだに書き換えないように複製する
  return structuredClone(preset.build());
}
