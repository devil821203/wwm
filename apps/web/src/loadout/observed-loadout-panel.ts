import { resolveEquipment, type EquipmentInstance } from '@wwm/game-data';
import { sumContributions, type Contribution } from '@wwm/stat-engine';
import measured from '../../../../data/staging/splendor-templates/observed-panel-2026-11-19.json';
import referenceGear from '../../../../data/staging/splendor-templates/player-equipment.json';
import { calculateSplendorReference } from '../player/splendor-reference';
import {
  loadoutSlots,
  type LoadoutSlot,
  type LoadoutSnapshot,
} from './loadout-history';
import { review100 } from './review-100';
import { activeLoadoutSets } from './loadout-sets';
import type { SetOptions, SetPlan } from './loadout-set-plan';
import { setGroups } from './loadout-set-plan';
import { defaultTrainingTheory } from './loadout-training';

const version = review100.version.id;
const statIds = new Map(review100.stats.map(({ name, id }) => [name, id]));
function resolveObserved(slot: LoadoutSlot, input?: EquipmentInstance) {
  if (!input || input.gameVersionId !== version) return;
  const def = review100.equipment.find(
    (entry) => entry.id === input.definitionId,
  );
  if (def?.loadout?.slot !== slot || def.setId !== input.setId) return;
  const resolved = resolveEquipment(input, review100).equipment;
  if (resolved.validation.status !== 'INVALID') return resolved;
}

function observedGearContributions(snapshot?: LoadoutSnapshot) {
  const rows = new Map<string, Contribution[]>();
  const assignments: SetPlan = {};
  let complete = true;
  const gear = snapshot?.slots ?? {};
  const add = (statId: string, contribution: Contribution) => {
    const entries = rows.get(statId) ?? [];
    entries.push(contribution);
    rows.set(statId, entries);
  };
  for (const slot of loadoutSlots) {
    const item = resolveObserved(slot, gear[slot]?.equipment);
    if (item?.setId) assignments[slot] = item.setId;
    if (slot === 'bow' || slot === 'archeryJade') continue;
    if (
      !item ||
      item.affixes.length !== 6 ||
      item.affixes.some((line) => line.effective.value === null)
    )
      complete = false;
    if (!item) continue;
    const values = [
      ...(item.effectiveBaseStats ?? []),
      ...item.affixes.flatMap((line) => {
        const affix = review100.affixes.find((a) => a.id === line.affixId);
        return affix ? [{ statId: affix.statId, value: line.effective }] : [];
      }),
    ];
    for (const [index, { statId, value }] of values.entries()) {
      add(statId, { id: `${slot}-${index}`, label: item.name ?? slot, value });
    }
  }
  return { rows, assignments, complete };
}

function observedTotals(
  base: Map<string, Contribution[]>,
  assignments: SetPlan,
  level: number,
) {
  const rows = new Map(base);
  for (const { set, bonuses } of activeLoadoutSets(
    assignments,
    review100,
    level,
  )) {
    for (const bonus of bonuses) {
      for (const { statId, value } of bonus.stats) {
        rows.set(statId, [
          ...(rows.get(statId) ?? []),
          {
            id: `set-${set.id}-${bonus.pieces}-${statId}`,
            label: `${set.name} ${bonus.pieces} 件`,
            value,
          },
        ]);
      }
    }
  }
  return new Map(
    [...rows].map(([id, list]) => [
      id,
      { ...sumContributions(list, version, false, []), list },
    ]),
  );
}

export function observedEquipmentTotals(snapshot?: LoadoutSnapshot) {
  const { rows, assignments } = observedGearContributions(snapshot);
  return observedTotals(rows, assignments, snapshot?.training?.level ?? 100);
}

// The dated reference gear entries are observed current values, never rolled caps.
const previousGear = new Map<string, number>();
const addPrevious = (stat: string, value: number) =>
  previousGear.set(stat, (previousGear.get(stat) ?? 0) + value);
for (const piece of referenceGear.equipment) {
  const attack = /^外功攻擊 (\d+)～(\d+)$/.exec(piece.base);
  if (attack) {
    addPrevious('最小外功攻擊', Number(attack[1]));
    addPrevious('最大外功攻擊', Number(attack[2]));
  }
  for (const row of [...piece.base.split('；'), ...piece.affixes]) {
    const stat = /^(?:\[轉\])?([^\d]+?) (\d+(?:\.\d+)?)(%)?$/.exec(row);
    if (stat) addPrevious(stat[1], Number(stat[2]));
  }
}
addPrevious('最大外功攻擊', 91); // 玉斗 3/4，已啟用二件。
addPrevious('外功防禦', 45); // 易相的同組防禦加成。

// This model holds the observed character and non-equipment conditions fixed.
// Only same-stat equipment changes are projected; the historical bow's numeric
// precision bonus was cut off, so ranged effects are shown in equipment totals
// but not substituted in the character estimate.
export function estimateObservedLoadout(
  snapshot: LoadoutSnapshot,
  totals: ReturnType<typeof observedEquipmentTotals>,
) {
  if (
    !supportsObservedScenario(snapshot) ||
    !observedGearContributions(snapshot).complete
  )
    return;
  return scoreObservedLoadout(totals);
}

export function supportsObservedScenario(snapshot: LoadoutSnapshot) {
  const training = snapshot.training ?? defaultTrainingTheory;
  return (
    training.level === measured.characterLevel &&
    training.martialArts.every(
      ({ name }, index) =>
        name === defaultTrainingTheory.martialArts[index].name,
    )
  );
}

function scoreObservedLoadout(
  totals: ReturnType<typeof observedEquipmentTotals>,
) {
  const next = (label: string, percentage = false) => {
    const row = totals.get(statIds.get(label) ?? '');
    if (!row) return 0; // This affix is absent from the complete simulated gear.
    const values = row.list.filter(
      ({ id }) =>
        !id.startsWith('set-yinyu-') &&
        !id.startsWith('set-jingxian-') &&
        !id.startsWith('set-zhuiying-'),
    );
    return values.some(({ value }) => value.value === null)
      ? NaN
      : values.reduce((sum, { value }) => sum + value.value!, 0) *
          (percentage ? 100 : 1);
  };
  const delta = (label: string, percentage = false) =>
    next(label, percentage) - (previousGear.get(label) ?? 0);
  const old = measured.values;
  const boundRate = (value: number) => Math.max(0, Math.min(100, value));
  const resistance = 1 + old.判定抗性 / 100;
  const panel = {
    氣血最大值: old.氣血最大值 + delta('氣血最大值'),
    外功防禦: old.外功防禦 + delta('外功防禦'),
    最小外功攻擊: old.最小外功攻擊 + delta('最小外功攻擊'),
    最大外功攻擊: old.最大外功攻擊 + delta('最大外功攻擊'),
    '精準率（實算）': boundRate(
      old['精準率（實算）'] + delta('精準率', true) / resistance,
    ),
    '會心率（實算）': boundRate(
      old['會心率（實算）'] + delta('會心率', true) / resistance,
    ),
    '會意率（實算）': boundRate(
      old['會意率（實算）'] + delta('會意率', true) / resistance,
    ),
  };
  if (
    Object.values(panel).some((value) => !Number.isFinite(value) || value < 0)
  )
    return;
  const values: Record<string, number> = {
    ...old,
    ...panel,
    最小鳴金攻擊: old.最小屬性攻擊,
    最大鳴金攻擊:
      old.最大屬性攻擊 + delta('最大鳴金攻擊') + delta('最大無相攻擊'),
    最小無相攻擊: 0,
    最大無相攻擊: 0,
    無相穿透: 0,
    外功穿透: old.外功穿透 + delta('外功穿透'),
    全部武學增效: next('全武學增效', true),
    劍武學增效: next('劍武學增傷', true),
    槍武學增效: next('槍武學增傷', true),
    單體奇術增傷: old.全部奇術增傷,
    群體奇術增傷: old.全部奇術增傷,
    指定技能增效: next('無名劍法・蓄力技增傷', true),
    對首領單位增傷: next('對首領單位增傷', true),
  };
  const result = calculateSplendorReference(
    {
      panelMode: 'EQUIPMENT_INCLUDED',
      recordedPanel: Object.entries(values).map(([label, value], index) => ({
        id: `observed-${index}`,
        label,
        value,
        unit: /率|增效|增傷|傷害加成/.test(label) ? '%' : '',
      })),
      recordedInnerWays: measured.innerWays,
    },
    1 + next('會心傷害增幅'),
  );
  return { panel, dps: result.dps };
}

// Defense and ranged bonuses do not enter this dated boss damage calculation.
// Within the four offensive slots, every distinct active static-bonus outcome
// is scored once, including mixed two-piece pairs and conflicts from locks.
export function optimizeObservedSets(
  snapshot: LoadoutSnapshot,
  options: SetOptions,
) {
  const { rows, assignments, complete } = observedGearContributions(snapshot);
  if (!complete || !supportsObservedScenario(snapshot)) return;
  const level = snapshot.training?.level ?? measured.characterLevel;
  const working = { ...assignments };
  const scores = new Map<string, number | null | undefined>();
  const slots = setGroups.MAIN_HAND_ACCESSORY;
  let winner = { ...assignments };
  const score = () => {
    const key = JSON.stringify(
      activeLoadoutSets(working, review100, level)
        .flatMap(({ set, bonuses }) =>
          set.group === 'MAIN_HAND_ACCESSORY'
            ? bonuses.flatMap((bonus) =>
                bonus.stats.map(({ statId, value }) => [statId, value.value]),
              )
            : [],
        )
        .sort(),
    );
    if (!scores.has(key)) {
      scores.set(
        key,
        scoreObservedLoadout(observedTotals(rows, working, level))?.dps,
      );
    }
    return scores.get(key);
  };
  let best = score();
  function search(index: number) {
    if (index === slots.length) {
      const dps = score();
      if (dps != null && (best == null || dps > best)) {
        winner = { ...working };
        best = dps;
      }
      return;
    }
    const slot = slots[index];
    const entry = snapshot.slots[slot];
    const eligible =
      !entry?.locked && !entry?.setLocked ? options[slot] : undefined;
    for (const id of eligible?.length ? eligible : [assignments[slot]]) {
      working[slot] = id;
      search(index + 1);
    }
  }
  search(0);
  return best == null ? undefined : winner;
}
