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
