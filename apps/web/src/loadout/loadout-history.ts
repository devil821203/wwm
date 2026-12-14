import type { EquipmentInstance } from '@wwm/game-data';

export const loadoutSlots = [
  'mainWeapon',
  'offWeapon',
  'head',
  'chest',
  'wrist',
  'legs',
  'ring',
  'pendant',
  'bow',
  'archeryJade',
] as const;

export type LoadoutSlot = (typeof loadoutSlots)[number];

export type LoadoutEntry = {
  equipment: EquipmentInstance;
  locked: boolean;
  setLocked: boolean;
  lockedPositions: number[];
};

export type LoadoutSnapshot = {
  schemaVersion: 1;
  revision: number;
  characterProfileId: string;
  dataVersion: string | null;
  slots: Partial<Record<LoadoutSlot, LoadoutEntry>>;
};

export type LoadoutHistory = {
  current: LoadoutSnapshot;
  past: LoadoutSnapshot[];
  future: LoadoutSnapshot[];
};

export type LoadoutPreview = {
  baseRevision: number;
  candidate: LoadoutSnapshot;
  complete: boolean;
};

const historyLimit = 50;

export function openLoadout(snapshot: LoadoutSnapshot): LoadoutHistory {
  return { current: structuredClone(snapshot), past: [], future: [] };
}

export function applyLoadout(
  history: LoadoutHistory,
  preview: LoadoutPreview,
):
  | { ok: true; history: LoadoutHistory }
  | { ok: false; reason: 'stale' | 'incomplete' } {
  const { current, past } = history;
  if (
    preview.baseRevision !== current.revision ||
    preview.candidate.characterProfileId !== current.characterProfileId
  ) {
    return { ok: false, reason: 'stale' };
  }
  if (!preview.complete) return { ok: false, reason: 'incomplete' };
  return {
    ok: true,
    history: {
      current: {
        ...structuredClone(preview.candidate),
        revision: current.revision + 1,
      },
      past: [...past, current].slice(-historyLimit),
      future: [],
    },
  };
}

export function undoLoadout(history: LoadoutHistory): LoadoutHistory {
  const previous = history.past.at(-1);
  if (!previous) return history;
  return {
    current: { ...previous, revision: history.current.revision + 1 },
    past: history.past.slice(0, -1),
    future: [...history.future, history.current],
  };
}

export function redoLoadout(history: LoadoutHistory): LoadoutHistory {
  const next = history.future.at(-1);
  if (!next) return history;
  return {
    current: { ...next, revision: history.current.revision + 1 },
    past: [...history.past, history.current].slice(-historyLimit),
    future: history.future.slice(0, -1),
  };
}
