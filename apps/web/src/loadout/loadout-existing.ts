import {
  archerySlot,
  isEquipmentWeapon,
  type Build,
  type PlayerArchive,
} from '@wwm/game-data';
import {
  loadoutSlots,
  type LoadoutSlot,
  type LoadoutSnapshot,
} from './loadout-history';

export function matchesEquipmentSlot(slot: LoadoutSlot, physical?: string) {
  if (slot === 'mainWeapon' || slot === 'offWeapon')
    return physical === slot.toLowerCase() || isEquipmentWeapon(physical);
  if (slot === 'archeryJade') return archerySlot(physical) === 'archery-ring';
  return physical === slot;
}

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
  const items = build.equipmentIds.map((id) => {
    const item = archive.equipment.find((entry) => entry.id === id);
    const defined = release?.equipment.find(
      (def) => def.id === item?.definitionId,
    )?.loadout?.slot;
    const hand = build.weaponHands?.[id];
    const assigned: LoadoutSlot | undefined =
      hand === 'MAIN' ? 'mainWeapon' : hand === 'OFF' ? 'offWeapon' : undefined;
    const matching = loadoutSlots.filter((slot) =>
      matchesEquipmentSlot(slot, item?.slotId),
    );
    const fixed =
      defined ?? assigned ?? (matching.length === 1 ? matching[0] : undefined);
    return { id, item, matching, fixed, assigned, defined };
  });
  // Reserve explicit slots before assigning weapons from saves without hand metadata.
  items.sort(
    (left, right) => Number(Boolean(right.fixed)) - Number(Boolean(left.fixed)),
  );
  for (const { id, item, matching, fixed, assigned, defined } of items) {
    const slot = fixed ?? matching.find((role) => !slots[role]);
    if (
      !item ||
      !slot ||
      slots[slot] ||
      (assigned &&
        (defined ? assigned !== defined : !matching.includes(assigned))) ||
      (item.gameVersionId != null &&
        item.gameVersionId !== character?.gameVersionId)
    ) {
      unmapped.push(item?.name ?? id);
      continue;
    }
    const old = snapshot.slots[slot];
    slots[slot] =
      old?.equipment.id === item.id
        ? {
            ...old,
            equipment: item,
            lockedPositions: old.lockedPositions.filter(
              (position) => position <= item.affixes.length,
            ),
          }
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
