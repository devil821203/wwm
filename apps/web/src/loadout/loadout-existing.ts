import type { Build, PlayerArchive } from '@wwm/game-data';
import {
  loadoutSlots,
  type LoadoutSlot,
  type LoadoutSnapshot,
} from './loadout-history';

export const compatibleKinds: Record<LoadoutSlot, readonly string[]> = {
  mainWeapon: ['sword', 'spear', 'weapon', 'mainweapon'],
  offWeapon: ['sword', 'spear', 'weapon', 'offweapon'],
  head: ['head'],
  chest: ['chest'],
  wrist: ['wrist'],
  legs: ['legs'],
  ring: ['ring'],
  pendant: ['pendant'],
  bow: ['bow'],
  archeryJade: ['archery-jade', 'archeryjade'],
};

export function loadoutFromExistingBuild(
  snapshot: LoadoutSnapshot,
  archive: Pick<PlayerArchive, 'equipment' | 'characters' | 'dataReleases'>,
  build: Build,
): { candidate: LoadoutSnapshot; unmapped: string[] } {
  const character = archive.characters.find(
    (item) => item.id === build.characterId,
  );
  const release = archive.dataReleases.find(
    (item) => item.version.id === character?.gameVersionId,
  );
  const slots: LoadoutSnapshot['slots'] = {};
  const unmapped: string[] = [];
  for (const id of build.equipmentIds) {
    const item = archive.equipment.find((entry) => entry.id === id);
    const defined = release?.equipment.find(
      (def) => def.id === item?.definitionId,
    )?.loadout?.slot;
    const slot =
      defined ??
      loadoutSlots.find(
        (role) =>
          !slots[role] &&
          item?.slotId &&
          compatibleKinds[role].includes(item.slotId),
      );
    if (!item || !slot || slots[slot]) {
      unmapped.push(item?.name ?? id);
      continue;
    }
    const old = snapshot.slots[slot];
    slots[slot] =
      old?.equipment.id === item.id
        ? old
        : {
            equipment: item,
            locked: false,
            setLocked: false,
            lockedPositions: [],
          };
  }
  return {
    candidate: structuredClone({
      ...snapshot,
      dataVersion: character?.gameVersionId ?? null,
      slots,
    }),
    unmapped,
  };
}
