import {
  generatedAffix,
  type GenerationStrategy,
} from './loadout-generation-strategy';
import {
  resolveEquipment,
  type EquipmentInstance,
  type GameDataRelease,
  type ResolvedValue,
} from '@wwm/game-data';
import {
  loadoutSlots,
  type LoadoutPreview,
  type LoadoutSlot,
  type LoadoutSnapshot,
} from './loadout-history';
import {
  planLoadoutSets,
  type SetOptions,
  type SetPlan,
  type SetSelection,
} from './loadout-set-plan';

export type LoadoutDefinition = {
  definitionId: string;
  equipmentLevel?: number;
  sourceIds: readonly string[];
  positions: readonly (readonly string[])[];
  tuningStage: number | null;
};

type Context = {
  release: GameDataRelease;
  rules: Partial<Record<LoadoutSlot, LoadoutDefinition[]>>;
  level: number;
  targetEquipmentLevel?: number;
  allowEstimatedValues: boolean;
  strategy?: GenerationStrategy;
  targetSlots?: readonly LoadoutSlot[];
  setSelection?: SetSelection;
  optimizeSets?: (
    candidate: LoadoutSnapshot,
    options: SetOptions,
  ) => SetPlan | undefined;
  evaluatedAt: string;
  makeId: () => string;
};

type Diagnostic = {
  slot: LoadoutSlot;
  message: string;
  severity: 'error' | 'warning';
};

type GenerationPreview = LoadoutPreview & { diagnostics: Diagnostic[] };

const rangedSlots = ['bow', 'archeryJade'] as const;

export function availableLoadoutSets(
  release: GameDataRelease,
  rules: Context['rules'],
  slot: LoadoutSlot,
  level: number,
  equipmentLevel: number,
) {
  const allowed = new Set(rules[slot]?.map(({ definitionId }) => definitionId));
  const ids = new Set(
    release.equipment.flatMap((definition) =>
      allowed.has(definition.id) &&
      definition.setId &&
      definition.requiredLevel !== null &&
      definition.requiredLevel <= level &&
      (definition.loadout?.equipmentLevel ??
        (release.purpose === 'SYNTHETIC_TEST'
          ? definition.requiredLevel
          : undefined)) === equipmentLevel
        ? [definition.setId]
        : [],
    ),
  );
  return (release.equipmentSets ?? []).filter(
    (set) =>
      ids.has(set.id) &&
      set.verified &&
      (!set.applicableSlots || set.applicableSlots.includes(slot)),
  );
}

function unchangedAmount(before: ResolvedValue, after: ResolvedValue) {
  const comparable = (value: ResolvedValue) =>
    value.status === 'ESTIMATED' ? { ...value, estimatedAt: '' } : value;
  return (
    JSON.stringify(comparable(before)) === JSON.stringify(comparable(after))
  );
}

function resolveSlot(
  slot: LoadoutSlot,
  rule: LoadoutDefinition,
  snapshot: LoadoutSnapshot,
  context: Context,
  requiredSet?: string,
): EquipmentInstance | undefined {
  const { release, evaluatedAt, allowEstimatedValues } = context;
  const strategy = context.strategy ?? { mode: 'max' };
  const def = release.equipment.find((item) => item.id === rule.definitionId);
  const previous = snapshot.slots[slot];
  if (
    previous &&
    (previous.lockedPositions.length || previous.setLocked) &&
    previous.equipment.gameVersionId !== release.version.id
  )
    return;
  const equipmentLevel =
    rule.equipmentLevel ??
    def?.loadout?.equipmentLevel ??
    (release.purpose === 'SYNTHETIC_TEST' ? def?.requiredLevel : undefined);
  const ranged = slot === 'bow' || slot === 'archeryJade';
  if (
    !def ||
    !rule.sourceIds.length ||
    !def.legality ||
    (!def.legality.verified &&
      release.equipmentEvidence !== 'USER_OBSERVATIONS') ||
    def.loadout?.slot !== slot ||
    !def.setId ||
    (requiredSet !== undefined && def.setId !== requiredSet) ||
    !release.version.availableLevels.includes(context.level) ||
    equipmentLevel !== (context.targetEquipmentLevel ?? context.level) ||
    def.requiredLevel === null ||
    def.requiredLevel > context.level ||
    !def.legality.tuningStages.includes(rule.tuningStage) ||
    rule.positions.length < def.legality.minAffixes ||
    rule.positions.length > def.legality.maxAffixes ||
    rule.positions.length !== (ranged ? 0 : 6) ||
    (previous?.setLocked && def.setId !== previous.equipment.setId)
  )
    return;

  const version = release.version.id;
  const unknown: ResolvedValue = {
    gameVersionId: version,
    status: 'UNKNOWN',
    value: null,
    reason: '尚未解析滿值',
  };
  const selected: EquipmentInstance['affixes'] = [];
  let attempts = 0;
  const legal = def.legality;
  const complete = (): EquipmentInstance | undefined => {
    const item = resolveEquipment(
      {
        id: previous?.equipment.id ?? 'loadout-preview',
        gameVersionId: version,
        definitionId: def.id,
        slotId: def.slotId,
        name: def.name,
        equipmentLevel,
        tierId: def.tierId,
        quality: def.quality,
        ...(def.setId ? { setId: def.setId } : {}),
        ...(ranged ? {} : { affixLayout: 'FIXED_RANDOM_TUNED' as const }),
        evidenceIds: [...rule.sourceIds],
        baseStats: [],
        affixes: selected,
        isChengYin: !ranged && strategy.mode === 'inherit',
        tuningStage: rule.tuningStage,
        creationMethod: 'GENERATED',
        generation: {
          algorithmVersion: release.equipmentEvidence
            ? 'loadout-generation-v2'
            : 'loadout-generation-v1',
          mode:
            strategy.mode === 'max' &&
            release.equipmentEvidence !== 'USER_OBSERVATIONS'
              ? 'PERFECT_LEGAL'
              : strategy.mode === 'random'
                ? 'RANDOM_LEGAL'
                : 'TARGET_AFFIX',
          seed: strategy.mode === 'random' ? strategy.seed : null,
          requestJson: JSON.stringify({
            strategy,
            slot,
            definitionId: def.id,
            sourceIds: rule.sourceIds,
          }),
          note:
            release.equipmentEvidence === 'USER_OBSERVATIONS'
              ? '使用版本化截圖與可用上限產生'
              : '依版本詞池與數值規則產生的配裝候選',
        },
        validation: { status: 'UNVERIFIED', reasons: [] },
      },
      release,
      { onlyExplicit: !allowEstimatedValues, estimatedAt: evaluatedAt },
    ).equipment;
    if (
      item.validation.status === 'INVALID' ||
      item.affixes.some((line) => line.effective.status === 'UNKNOWN') ||
      (release.equipmentEvidence !== 'USER_OBSERVATIONS' &&
        ((!ranged && !item.effectiveBaseStats?.length) ||
          item.effectiveBaseStats?.some(
            (stat) => stat.value.status === 'UNKNOWN',
          )))
    )
      return;
    for (const position of previous?.lockedPositions ?? []) {
      const old = previous?.equipment.affixes[position - 1];
      const next = item.affixes[position - 1];
      if (
        !old ||
        !next ||
        old.affixId !== next.affixId ||
        !unchangedAmount(old.effective, next.effective) ||
        !unchangedAmount(old.maximum, next.maximum)
      )
        return;
      item.affixes[position - 1] = structuredClone(old);
    }
    return item;
  };
  // Check empty pools once, before searching combinations. In particular,
  // a missing final cap must not trigger thousands of identical failed lookups.
  const pools = rule.positions.map((ids, position) => {
    const old = previous?.equipment.affixes[position];
    const locked = previous?.lockedPositions.includes(position + 1);
    return ids
      .flatMap((id) => {
        if (!def.allowedAffixIds.includes(id)) return [];
        if (locked) return old?.affixId === id ? [old] : [];
        const statId = release.affixes.find((a) => a.id === id)?.statId;
        const stat = release.stats.find((s) => s.id === statId);
        const caps = release.affixCaps.filter(
          (c) =>
            c.gameVersionId === version &&
            c.affixId === id &&
            c.tierId === def.tierId &&
            c.quality === def.quality &&
            c.tuningStage === rule.tuningStage,
        );
        if (caps.length !== 1 || caps[0].unit !== stat?.unit) return [];
        const line = generatedAffix(
          caps[0],
          strategy,
          allowEstimatedValues,
          unknown,
          evaluatedAt,
          slot + ':' + position + ':' + id,
        );
        return line ? [line] : [];
      })
      .sort((a, b) => {
        const estimated = (id: string) =>
          Number(
            release.affixCaps.some(
              (c) =>
                c.tierId === def.tierId &&
                c.quality === def.quality &&
                c.tuningStage === rule.tuningStage &&
                c.affixId === id &&
                (strategy.mode === 'inherit' ? c.chengYinValue : c.maximum)
                  .status !== 'RECORDED',
            ),
          );
        return estimated(a.affixId) - estimated(b.affixId);
      });
  });
  if (pools.some((pool) => !pool.length)) return;
  function search(position: number): EquipmentInstance | undefined {
    if (++attempts > 5000) return;
    if (position === rule.positions.length) return complete();
    for (const affix of pools[position]) {
      const id = affix.affixId;
      if (
        attempts > 5000 ||
        (position >= 1 &&
          position <= 4 &&
          selected.slice(1).some((line) => line.affixId === id)) ||
        legal.exclusionGroups.some(
          (group) =>
            group.includes(id) &&
            selected.some((line) => group.includes(line.affixId)),
        )
      )
        continue;
      selected.push(affix);
      const result = search(position + 1);
      selected.pop();
      if (result) return result;
    }
  }
  return search(0);
}

export function previewGeneratedLoadout(
  snapshot: LoadoutSnapshot,
  context: Context,
): GenerationPreview {
  const candidate = structuredClone(snapshot);
  const diagnostics: Diagnostic[] = [];
  const find = (slot: LoadoutSlot, requiredSet?: string) => {
    const entry = snapshot.slots[slot];
    if (entry?.locked) {
      const item = entry.equipment;
      const rule = context.rules[slot]?.find(
        (r) => r.definitionId === item.definitionId,
      );
      const def = context.release.equipment.find(
        (d) => d.id === item.definitionId,
      );
      if (
        !rule ||
        !def ||
        def.loadout?.slot !== slot ||
        !context.release.version.availableLevels.includes(context.level) ||
        def.requiredLevel === null ||
        def.requiredLevel > context.level ||
        item.slotId !== def.slotId ||
        item.tierId !== def.tierId ||
        item.quality !== def.quality ||
        item.setId !== def.setId ||
        item.tuningStage !== rule.tuningStage ||
        item.equipmentLevel !==
          (context.targetEquipmentLevel ?? context.level) ||
        item.affixes.length !== rule.positions.length ||
        new Set(item.affixes.slice(1, 5).map((a) => a.affixId)).size !==
          Math.min(4, item.affixes.length) ||
        item.affixes.some(
          (a, i) =>
            !rule.positions[i].includes(a.affixId) ||
            a.effective.value === null ||
            (!context.allowEstimatedValues &&
              a.effective.status === 'ESTIMATED'),
        )
      )
        return;
      const checked = resolveEquipment(item, context.release, {
        estimatedAt: context.evaluatedAt,
        onlyExplicit: !context.allowEstimatedValues,
      }).equipment;
      if (
        checked.validation.status === 'INVALID' ||
        checked.effectiveBaseStats?.some(
          (stat, i) =>
            !item.effectiveBaseStats?.[i] ||
            !unchangedAmount(stat.value, item.effectiveBaseStats[i].value),
        ) ||
        checked.affixes.some(
          (a, i) => !unchangedAmount(a.effective, item.affixes[i].effective),
        )
      )
        return;
      return (!requiredSet || item.setId === requiredSet) &&
        item.gameVersionId === context.release.version.id &&
        item.validation.status !== 'INVALID'
        ? item
        : undefined;
    }
    for (const rule of context.rules[slot] ?? []) {
      const item = resolveSlot(slot, rule, snapshot, context, requiredSet);
      if (item) return item;
    }
  };
  const put = (slot: LoadoutSlot, item: EquipmentInstance | undefined) => {
    const existing = candidate.slots[slot];
    if (!item) {
      diagnostics.push({
        slot,
        message:
          existing?.locked ||
          existing?.lockedPositions.length ||
          existing?.setLocked
            ? '鎖定內容與可用版本規則或套裝配對衝突'
            : context.release.equipmentEvidence === 'USER_OBSERVATIONS' &&
                context.strategy?.mode === 'inherit'
              ? '缺少適用承音值或定音承音規則，請改用滿值或匯入完整版本'
              : context.release.equipmentEvidence === 'USER_OBSERVATIONS' &&
                  (context.strategy?.mode === 'random' ||
                    context.strategy?.mode === 'ratio')
                ? '下限或步進未知，請匯入完整規則或改用滿值'
                : context.release.equipmentEvidence === 'USER_OBSERVATIONS' &&
                    !context.allowEstimatedValues
                  ? '定音缺明確上限，請允許預估值或匯入已核實版本'
                  : '缺少可生成的版本定義、位置詞池、基礎值或滿值，請到配裝資料維護核對',
        severity: 'error',
      });
      return;
    }
    if (!existing?.locked) {
      candidate.slots[slot] = {
        equipment: {
          ...item,
          id:
            existing && (existing.setLocked || existing.lockedPositions.length)
              ? existing.equipment.id
              : context.makeId(),
        },
        locked: false,
        setLocked: existing?.setLocked ?? false,
        lockedPositions: existing?.lockedPositions ?? [],
      };
    }
    if (
      item.validation.status !== 'VALID' &&
      !context.release.equipmentEvidence
    ) {
      diagnostics.push({
        slot,
        message:
          context.release.equipmentEvidence === 'USER_OBSERVATIONS'
            ? '待審核，階段及適用版本未知'
            : item.validation.reasons.join('；'),
        severity: 'warning',
      });
    }
  };
  const targets = new Set(context.targetSlots ?? loadoutSlots);
  const [bow, jade] = rangedSlots;
  if (targets.has(bow) || targets.has(jade)) {
    targets.add(bow);
    targets.add(jade);
  }
  const selection = context.setSelection ?? { mode: 'auto' };
  const options: SetOptions = {};
  for (const slot of targets) {
    options[slot] = availableLoadoutSets(
      context.release,
      context.rules,
      slot,
      context.level,
      context.targetEquipmentLevel ?? context.level,
    ).map(({ id }) => id);
  }
  const { plan, locked } = planLoadoutSets(
    snapshot,
    context.release,
    options,
    selection,
    targets,
  );
  const plannedItem = (slot: LoadoutSlot, id: string | undefined) =>
    id && options[slot]?.includes(id) ? find(slot, id) : undefined;
  for (const slot of loadoutSlots.slice(0, -2)) {
    if (targets.has(slot)) put(slot, plannedItem(slot, plan[slot]));
  }
  if (targets.has(bow)) {
    const required = new Set([locked[bow], locked[jade]].filter(Boolean));
    if (!required.size && selection.mode === 'specified') {
      for (const id of [
        selection.assignments[bow],
        selection.assignments[jade],
      ])
        if (id) required.add(id);
    }
    const bowSets =
      required.size > 0 ? [...required] : [plan[bow], ...(options[bow] ?? [])];
    let pair: [EquipmentInstance, EquipmentInstance] | undefined;
    if (required.size < 2) {
      for (const set of new Set(bowSets)) {
        const first = plannedItem(bow, set);
        const second = plannedItem(jade, set);
        if (first && second) {
          pair = [first, second];
          break;
        }
      }
    }
    put(bow, pair?.[0]);
    put(jade, pair?.[1]);
  }
  for (const slot of loadoutSlots) {
    const entry = candidate.slots[slot];
    if (
      entry &&
      entry.equipment.gameVersionId !== context.release.version.id &&
      !diagnostics.some((d) => d.slot === slot && d.severity === 'error')
    )
      diagnostics.push({
        slot,
        severity: 'error',
        message: '其他部位屬於不同版本，請切回原版本或重新生成整套',
      });
  }
  candidate.dataVersion = context.release.version.id;
  if (
    selection.mode === 'dps' &&
    !diagnostics.some((entry) => entry.severity === 'error')
  ) {
    const best = context.optimizeSets?.(candidate, options);
    if (best)
      return previewGeneratedLoadout(snapshot, {
        ...context,
        setSelection: { mode: 'specified', assignments: best },
      });
    diagnostics.push({
      slot: context.targetSlots?.[0] ?? 'mainWeapon',
      message: '目前配裝缺少可用的同情境 DPS，無法進行套裝排名',
      severity: 'error',
    });
  }
  return {
    baseRevision: snapshot.revision,
    candidate,
    diagnostics,
    complete:
      targets.size > 0 &&
      !diagnostics.some((entry) => entry.severity === 'error'),
  };
}

/** Derive policies only from the selected version's explicitly mapped definitions. */
export function loadoutRulesForRelease(
  release: GameDataRelease,
): Context['rules'] {
  const rules: Context['rules'] = {};
  for (const definition of release.equipment) {
    const policy = definition.loadout;
    if (
      !policy ||
      (release.equipmentEvidence !== 'USER_OBSERVATIONS' &&
        (!definition.legality?.verified || policy.tuningStage === null))
    )
      continue;
    (rules[policy.slot] ??= []).push({
      ...policy,
      definitionId: definition.id,
    });
  }
  return rules;
}

export function previewMaxLoadout(snapshot: LoadoutSnapshot, context: Context) {
  return previewGeneratedLoadout(snapshot, {
    ...context,
    strategy: { mode: 'max' },
  });
}
