import preset from './generation-preset.json' with { type: 'json' };
import { loadoutSlots, type LoadoutSlot } from './loadout-history';

type MartialArtTheory = { name: string; rank: number | null };
export type TrainingTheory = {
  level: number | null;
  worldLevel: number | null;
  breakthrough: string;
  martialArts: [MartialArtTheory, MartialArtTheory];
  innerWays: [string, string, string, string];
  armory: 'general' | 'splendor' | null;
  fiveTones: [
    number | null,
    number | null,
    number | null,
    number | null,
    number | null,
  ];
  resonance: Partial<Record<LoadoutSlot, number>>;
};

export const resonanceSlots = loadoutSlots.slice(0, 8);
export const defaultTrainingTheory: TrainingTheory = {
  level: preset.characterLevel,
  worldLevel: preset.worldLevel,
  breakthrough: '',
  martialArts: [
    { name: preset.primaryMartialArt, rank: null },
    { name: preset.secondaryMartialArt, rank: null },
  ],
  innerWays: ['', '', '', ''],
  armory: null,
  fiveTones: [null, null, null, null, null],
  resonance: {},
};

function obj(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}
function integer(
  value: unknown,
  min: number,
  max = Number.MAX_SAFE_INTEGER,
): value is number | null {
  return (
    value === null ||
    (typeof value === 'number' &&
      Number.isSafeInteger(value) &&
      value >= min &&
      value <= max)
  );
}
function name(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 100;
}

export function decodeTrainingTheory(value: unknown): TrainingTheory {
  if (
    !obj(value) ||
    !integer(value.level, 1) ||
    !integer(value.worldLevel, 1) ||
    !name(value.breakthrough) ||
    !Array.isArray(value.martialArts) ||
    value.martialArts.length !== 2 ||
    !value.martialArts.every(
      (art: unknown) => obj(art) && name(art.name) && integer(art.rank, 1),
    ) ||
    !Array.isArray(value.innerWays) ||
    value.innerWays.length !== 4 ||
    !value.innerWays.every(name) ||
    (value.armory !== null &&
      value.armory !== 'general' &&
      value.armory !== 'splendor') ||
    !Array.isArray(value.fiveTones) ||
    value.fiveTones.length !== 5 ||
    !value.fiveTones.every((tone: unknown) => integer(tone, 0)) ||
    !obj(value.resonance) ||
    !Object.entries(value.resonance).every(
      ([slot, layer]) =>
        resonanceSlots.includes(slot as LoadoutSlot) &&
        layer !== null &&
        integer(layer, 0, 75),
    )
  ) {
    throw new Error('理論養成格式無法辨識');
  }
  return value as TrainingTheory;
}
