import preset from './generation-preset.json';
import type { GenerationStrategy } from './loadout-generation-strategy';

const settingsKey = 'wwm.loadout-generation-settings';
export type GenerationSettings = {
  version: string;
  quality: string;
  mode: GenerationStrategy['mode'];
  allowEstimated: boolean;
  ratio: string;
  seed: string;
};

const defaults: GenerationSettings = {
  version: '',
  quality: preset.quality,
  mode: 'max',
  allowEstimated: preset.allowEstimatedValues,
  ratio: '0.9',
  seed: '0',
};

type StorageAccess = Pick<Storage, 'getItem' | 'setItem'>;

function valid(value: unknown): value is GenerationSettings {
  if (!value || typeof value !== 'object') return false;
  const settings = value as Partial<GenerationSettings>;
  return (
    typeof settings.version === 'string' &&
    typeof settings.quality === 'string' &&
    Boolean(settings.quality) &&
    ['max', 'inherit', 'ratio', 'random'].includes(settings.mode ?? '') &&
    typeof settings.allowEstimated === 'boolean' &&
    typeof settings.ratio === 'string' &&
    Number(settings.ratio) > 0 &&
    Number(settings.ratio) <= 1 &&
    typeof settings.seed === 'string' &&
    Boolean(settings.seed.trim()) &&
    Number.isInteger(Number(settings.seed)) &&
    Number(settings.seed) >= 0 &&
    Number(settings.seed) <= 4294967295
  );
}

export function readGenerationSettings(
  storage?: StorageAccess,
): GenerationSettings {
  try {
    const stored: unknown = JSON.parse(
      (storage ?? localStorage).getItem(settingsKey) ?? 'null',
    );
    if (valid(stored)) return stored;
  } catch {
    return { ...defaults };
  }
  return { ...defaults };
}

export function saveGenerationSettings(
  storage: StorageAccess,
  settings: GenerationSettings,
) {
  if (!valid(settings)) throw new Error('請輸入 0–1 之間的正比例及有效種子。');
  storage.setItem(settingsKey, JSON.stringify(settings));
}
