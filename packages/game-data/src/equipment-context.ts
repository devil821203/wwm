export function archerySlot(slotId: string | undefined) {
  if (slotId === 'bow') return 'bow';
  if (
    slotId === 'archery_ring' ||
    slotId === 'archery-ring' ||
    slotId === 'archery-jade' ||
    slotId === 'archeryjade' ||
    slotId === 'archeryJade'
  )
    return 'archery-ring';
  return undefined;
}

export function equipmentSetGroup(slotId: string | undefined) {
  if (archerySlot(slotId)) return 'ARCHERY';
  if (slotId && ['head', 'chest', 'legs', 'wrist'].includes(slotId))
    return 'ARMOR';
  return 'MAIN_HAND_ACCESSORY';
}

export function resolveArenaEffects<
  T extends { effectId: string; quality: string },
>(entries: readonly T[], mode: 'PVE' | 'PVP') {
  const active: T[] = [];
  const unresolved: string[] = [];
  if (mode === 'PVP') {
    const groups = new Map<string, T[]>();
    for (const entry of entries) {
      const group = groups.get(entry.effectId) ?? [];
      group.push(entry);
      groups.set(entry.effectId, group);
    }
    for (const [id, group] of groups) {
      if (new Set(group.map((entry) => entry.quality)).size > 1)
        unresolved.push(id);
      else active.push(group[0]);
    }
  }
  return { active, unresolved };
}
import weaponTypes from './weapon-types.json' with { type: 'json' };

export const equipmentWeaponTypes: Readonly<Record<string, string>> =
  weaponTypes;

export function isEquipmentWeapon(slot: string | undefined) {
  return (
    slot === 'weapon' ||
    (slot !== undefined && Object.hasOwn(weaponTypes, slot))
  );
}

export function equipmentLoadoutSlot(
  slot: string | undefined,
  hand?: 'MAIN' | 'OFF',
) {
  if (hand && isEquipmentWeapon(slot))
    return hand === 'MAIN' ? 'main-weapon' : 'off-weapon';
  return archerySlot(slot) ?? slot;
}

export function weaponHandFor(slot: string | undefined) {
  return slot === 'spear' ? 'OFF' : 'MAIN';
}

export function placeEquipment(
  equipmentIds: string[],
  weaponHands: Record<string, 'MAIN' | 'OFF'> | undefined,
  equipment: readonly { id: string; slotId?: string }[],
  selected: { id: string; slotId?: string },
  hand?: 'MAIN' | 'OFF',
) {
  const target = equipmentLoadoutSlot(selected.slotId, hand);
  const ids = equipmentIds.filter((id) => {
    if (id === selected.id) return false;
    const slot = equipment.find((entry) => entry.id === id)?.slotId;
    return (
      !target ||
      equipmentLoadoutSlot(
        slot,
        weaponHands?.[id] ??
          (hand && isEquipmentWeapon(slot) ? weaponHandFor(slot) : undefined),
      ) !== target
    );
  });
  const hands = Object.fromEntries(
    Object.entries(weaponHands ?? {}).filter(([id]) => ids.includes(id)),
  );
  if (hand) hands[selected.id] = hand;
  return {
    equipmentIds: [...ids, selected.id],
    weaponHands: Object.keys(hands).length ? hands : undefined,
  };
}
