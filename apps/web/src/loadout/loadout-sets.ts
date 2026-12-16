import { resolveEquipment, type GameDataRelease } from '@wwm/game-data';
import type { LoadoutSlot, LoadoutSnapshot } from './loadout-history';

export function previewSetChanges(
  snapshot: LoadoutSnapshot,
  slots: readonly LoadoutSlot[],
  setId: string,
  release: GameDataRelease,
  evaluatedAt: string,
) {
  const candidate = structuredClone(snapshot);
  const diagnostics: {
    slot: LoadoutSlot;
    message: string;
    severity: 'error' | 'warning';
  }[] = [];
  const selected = new Set(slots);
  if (selected.has('bow') || selected.has('archeryJade')) {
    selected.add('bow');
    selected.add('archeryJade');
  }
  for (const slot of selected) {
    const fail = (message: string) =>
      diagnostics.push({ slot, message, severity: 'error' });
    const entry = candidate.slots[slot];
    const item = entry?.equipment;
    if (!entry || !item) {
      fail('此部位沒有可變更套裝的裝備');
      continue;
    }
    if (
      item.gameVersionId !== release.version.id ||
      !release.equipmentSets?.some((set) => set.id === setId && set.verified)
    ) {
      fail('缺少同版本已驗證的套裝定義');
      continue;
    }
    if (item.setId === setId) continue;
    if (entry.locked || entry.setLocked) {
      fail('裝備或套裝已鎖定');
      continue;
    }
    const matches = release.equipment.filter(
      (definition) =>
        definition.setId === setId &&
        definition.loadout?.slot === slot &&
        definition.slotId === item.slotId &&
        definition.tierId === item.tierId &&
        definition.quality === item.quality &&
        (definition.loadout.equipmentLevel ?? definition.requiredLevel) ===
          item.equipmentLevel &&
        definition.loadout.tuningStage === item.tuningStage &&
        (definition.legality?.verified || release.equipmentEvidence) &&
        definition.loadout.positions.length === item.affixes.length &&
        item.affixes.every((affix, i) =>
          definition.loadout!.positions[i].includes(affix.affixId),
        ),
    );
    if (matches.length !== 1) {
      fail('找不到唯一的同條件套裝定義，或原詞條不適用');
      continue;
    }
    const definition = matches[0];
    const resolved = resolveEquipment(
      {
        ...item,
        setId,
        definitionId: definition.id,
        name: definition.name,
      },
      release,
      { estimatedAt: evaluatedAt },
    ).equipment;
    if (
      resolved.validation.status === 'INVALID' ||
      resolved.affixes.some(
        (affix, i) =>
          JSON.stringify(affix.effective) !==
          JSON.stringify(item.affixes[i].effective),
      )
    ) {
      fail('換套裝會令詞條不合法或改變現有數值來源');
      continue;
    }
    if (resolved.validation.status === 'UNVERIFIED') {
      diagnostics.push({
        slot,
        message: resolved.validation.reasons.join('；'),
        severity: 'warning',
      });
    }
    entry.equipment = resolved;
  }
  return {
    baseRevision: snapshot.revision,
    candidate,
    complete:
      selected.size > 0 &&
      diagnostics.every((item) => item.severity !== 'error'),
    diagnostics,
  };
}

export function setSummary(
  snapshot: LoadoutSnapshot,
  release: GameDataRelease,
) {
  const counts = new Map<string, number>();
  for (const [slot, entry] of Object.entries(snapshot.slots)) {
    const id = entry.equipment.setId;
    if (
      !id ||
      slot === 'archeryJade' ||
      (slot === 'bow' && snapshot.slots.archeryJade?.equipment.setId !== id)
    )
      continue;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return (
    [...counts]
      .map(
        ([id, n]) =>
          (release.equipmentSets?.find((s) => s.id === id)?.name ?? id) +
          ' × ' +
          n,
      )
      .join('　') || '尚無套裝'
  );
}
