import type { GameDataRelease } from '@wwm/game-data';
import {
  loadoutSlots,
  type LoadoutSlot,
  type LoadoutSnapshot,
} from './loadout-history';
import { defaultTrainingTheory } from './loadout-training';

export const setGroups = {
  MAIN_HAND_ACCESSORY: ['mainWeapon', 'offWeapon', 'ring', 'pendant'],
  ARMOR: ['head', 'chest', 'wrist', 'legs'],
  ARCHERY: ['bow', 'archeryJade'],
} as const satisfies Record<string, readonly LoadoutSlot[]>;

export type SetGroup = keyof typeof setGroups;
export type SetPlan = Partial<Record<LoadoutSlot, string>>;
export type SetSelection =
  | { mode: 'auto' | 'preserve' | 'dps' }
  | { mode: 'specified'; assignments: SetPlan };
export type SetOptions = Partial<Record<LoadoutSlot, readonly string[]>>;

export function planLoadoutSets(
  snapshot: LoadoutSnapshot,
  release: GameDataRelease,
  options: SetOptions,
  selection: SetSelection,
  targets: ReadonlySet<LoadoutSlot>,
) {
  const locked: SetPlan = {};
  const plan: SetPlan = {};
  const arts = (snapshot.training ?? defaultTrainingTheory).martialArts.map(
    ({ name }) => name,
  );
  const rank = (id: string) => {
    const effect = release.equipmentSets?.find(
      (set) => set.id === id,
    )?.observedFourPiece;
    if (!effect?.martialArts) return 0;
    const matches = arts.filter((name) =>
      effect.martialArts!.includes(name),
    ).length;
    if (effect.requiresSameWeapon) {
      // A matching name pair proves the same weapon; distinct names may still
      // share a weapon, but the observed version has no complete weapon map.
      return matches === 2 && arts[0] === arts[1] ? matches : -1;
    }
    return matches || -1;
  };
  for (const slot of loadoutSlots) {
    const entry = snapshot.slots[slot];
    if (
      entry &&
      (entry.locked || entry.setLocked || selection.mode === 'preserve')
    )
      locked[slot] = entry.equipment.setId;
  }
  for (const slots of Object.values(setGroups)) {
    const members = slots.filter((slot) => targets.has(slot));
    if (!members.length) continue;
    const eligible = (release.equipmentSets ?? [])
      .map((set) => set.id)
      .filter((id) => members.every((slot) => options[slot]?.includes(id)))
      .sort((left, right) => rank(right) - rank(left));
    for (const slot of members)
      plan[slot] =
        locked[slot] ??
        (selection.mode === 'specified'
          ? selection.assignments[slot]
          : undefined) ??
        eligible[0] ??
        options[slot]?.[0];
  }
  return { plan, locked };
}
