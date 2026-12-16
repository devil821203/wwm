import { resolveEquipment, type GameDataRelease } from '@wwm/game-data';
import {
  loadoutSlots,
  type LoadoutSlot,
  type LoadoutSnapshot,
} from './loadout-history';
import type { SetPlan } from './loadout-set-plan';

export function previewSetChanges(
  snapshot: LoadoutSnapshot,
  slots: readonly LoadoutSlot[],
  setId: string,
  release: GameDataRelease,
  evaluatedAt: string,
) {
  return previewSetAssignments(
    snapshot,
    Object.fromEntries(slots.map((slot) => [slot, setId])),
    release,
    evaluatedAt,
  );
}

export function previewSetAssignments(
  snapshot: LoadoutSnapshot,
  assignments: SetPlan,
  release: GameDataRelease,
  evaluatedAt: string,
) {
  const candidate = structuredClone(snapshot);
  const diagnostics: {
    slot: LoadoutSlot;
    message: string;
    severity: 'error' | 'warning';
  }[] = [];
  const requested = { ...assignments };
  const ranged = requested.bow ?? requested.archeryJade;
  if (ranged) {
    if (
      requested.bow &&
      requested.archeryJade &&
      requested.bow !== requested.archeryJade
    ) {
      return {
        baseRevision: snapshot.revision,
        candidate,
        complete: false,
        diagnostics: [
          {
            slot: 'bow' as const,
            severity: 'error' as const,
            message: '弓箭與射玦必須使用同一套裝',
          },
        ],
      };
    }
    requested.bow = ranged;
    requested.archeryJade = ranged;
  }
  for (const slot of loadoutSlots) {
    const setId = requested[slot];
    if (!setId) continue;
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
      !release.equipmentSets?.some(
        (set) =>
          set.id === setId &&
          set.verified &&
          (!set.applicableSlots || set.applicableSlots.includes(slot)),
      )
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
    if (
      resolved.validation.status === 'UNVERIFIED' &&
      !release.equipmentEvidence
    ) {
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
      Object.values(requested).some(Boolean) &&
      diagnostics.every((item) => item.severity !== 'error'),
    diagnostics,
  };
}

export function equippedSetAssignments(
  snapshot: LoadoutSnapshot,
  release: GameDataRelease,
) {
  const assignments: SetPlan = {};
  for (const slot of loadoutSlots) {
    const item = snapshot.slots[slot]?.equipment;
    if (
      !item?.setId ||
      item.gameVersionId !== release.version.id ||
      item.validation.status === 'INVALID'
    )
      continue;
    const def = release.equipment.find(
      (definition) => definition.id === item.definitionId,
    );
    if (def?.setId === item.setId && def.loadout?.slot === slot)
      assignments[slot] = item.setId;
  }
  return assignments;
}

export function activeLoadoutSets(
  assignments: SetPlan,
  release: GameDataRelease,
  level: number,
) {
  const counts = new Map<string, number>();
  const pair = assignments.bow && assignments.bow === assignments.archeryJade;
  for (const slot of loadoutSlots) {
    const id = assignments[slot];
    if (id && (pair || (slot !== 'bow' && slot !== 'archeryJade')))
      counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return (release.equipmentSets ?? []).flatMap((set) => {
    const pieces = counts.get(set.id);
    return pieces && set.verified
      ? [
          {
            set,
            pieces,
            bonuses: set.bonuses.filter(
              (bonus) =>
                pieces >= bonus.pieces &&
                (bonus.effectiveLevel == null || level >= bonus.effectiveLevel),
            ),
            fourPiece: pieces >= 4 ? set.observedFourPiece : undefined,
          },
        ]
      : [];
  });
}
