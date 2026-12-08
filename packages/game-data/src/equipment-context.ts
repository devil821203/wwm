export function archerySlot(slotId: string | undefined) {
  if (slotId === 'bow') return 'bow';
  if (slotId === 'archery_ring' || slotId === 'archery-ring')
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
