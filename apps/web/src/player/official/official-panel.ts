import type { EquipmentInstance, ResolvedValue } from '@wwm/game-data';
import { sumContributions, type Contribution } from '@wwm/stat-engine';
import { activeLoadoutSets } from '../../loadout/loadout-sets';
import type { SetPlan } from '../../loadout/loadout-set-plan';
import { review100 } from '../../loadout/review-100';
import {
  dashboardVersion,
  referenceValue,
  statName,
  statsById,
} from './official-reference';

export function officialEquipmentPanel(
  equipment: readonly EquipmentInstance[],
  level?: number,
) {
  const rows = new Map<string, Contribution[]>();
  const sets: SetPlan = {};
  const add = (
    id: string,
    contributionId: string,
    title: string,
    value: ResolvedValue,
  ) => {
    const list = rows.get(id) ?? [];
    list.push({ id: contributionId, label: title, value });
    rows.set(id, list);
  };
  for (const item of equipment) {
    const slot = item.officialImport?.slot;
    if (!slot) continue;
    if (item.setId) sets[slot] = item.setId;
    if (slot === 'bow' || slot === 'archeryJade') continue;
    for (const { statId, value } of item.effectiveBaseStats ?? item.baseStats)
      add(statId, item.id + statId, item.name ?? slot, value);
    item.affixes.forEach((affix, index) =>
      add(affix.affixId, item.id + index, item.name ?? slot, affix.effective),
    );
  }
  const effects = activeLoadoutSets(sets, review100, level ?? 0);
  for (const { set, bonuses } of effects) {
    if (
      !equipment
        .filter((item) => item.setId === set.id)
        .every((item) => item.equipmentLevel === 100)
    )
      continue;
    for (const bonus of bonuses) {
      if (bonus.pieces !== 2 || level === undefined) continue;
      for (const { statId, value } of bonus.stats) {
        if (value.value !== null)
          add(
            statId,
            set.id,
            set.name,
            referenceValue(
              value.value,
              '100 階已觀察套裝，匯入快照的 Build 未確認',
            ),
          );
      }
    }
  }
  return {
    effects,
    totals: [...rows].map(([id, items]) => {
      const key = statsById.get(id) ?? id;
      const weaponFamily =
        key.endsWith('DmgBoost') && key !== 'allMysticDmgBoost';
      const contributions =
        weaponFamily && items.every(({ value }) => value.value !== null)
          ? [
              items.reduce((best, item) =>
                item.value.value! > best.value.value! ? item : best,
              ),
            ]
          : items;
      return {
        id,
        name: statName(key),
        ...sumContributions(contributions, dashboardVersion, false, []),
      };
    }),
  };
}
