import {
  BuildSchema,
  CharacterSchema,
  EquipmentInstanceSchema,
  GameDataReleaseSchema,
  archerySlot,
  equipmentSetGroup,
  equipmentLoadoutSlot,
  resolveArenaEffects,
  resolveEquipment,
  summarizeProvenance,
  type Build,
  type Character,
  type EquipmentInstance,
  type GameDataRelease,
  type ResolvedValue,
  type ResultProvenance,
} from '@wwm/game-data';

export type EngineRequest = {
  build: Build;
  character: Character;
  equipment: EquipmentInstance[];
  release?: GameDataRelease;
  onlyExplicit: boolean;
  evaluatedAt: string;
  combatMode?: 'PVE' | 'PVP';
};
export type Contribution = { id: string; label: string; value: ResolvedValue };
export type DerivedValue = {
  value: number | null;
  status: 'EXPLICIT' | 'ESTIMATED' | 'UNKNOWN';
  provenance: ResultProvenance;
  dependencies: Record<string, ResolvedValue>;
};
export type AggregatedStat = DerivedValue & {
  statId: string;
  unit: string;
  contributions: Contribution[];
};
export type Aggregation = {
  gameVersionId: string | null;
  stats: Record<string, AggregatedStat>;
  issues: string[];
  warnings: string[];
  outgoingFourPiece?: NonNullable<
    NonNullable<GameDataRelease['equipmentSets']>[number]['pveFourPiece']
  >[];
  activeSets?: {
    id: string;
    name: string;
    count: number;
    threshold: number;
    effectiveLevel?: number | null;
  }[];
  arenaEffects?: ReturnType<
    typeof resolveArenaEffects<{ effectId: string; quality: string }>
  >;
};
const unknown = (version: string | null, reason: string): ResolvedValue => ({
  status: 'UNKNOWN',
  gameVersionId: version,
  value: null,
  reason,
});
export function traceValues(
  dependencies: Record<string, ResolvedValue>,
  version: string,
  onlyExplicit: boolean,
  issues: string[] = [],
  extraEstimates: string[] = [],
): {
  dependencies: Record<string, ResolvedValue>;
  provenance: ResultProvenance;
} {
  const filtered = Object.fromEntries(
    Object.entries(dependencies).map(([id, value]) => [
      id,
      onlyExplicit && value.status === 'ESTIMATED'
        ? unknown(value.gameVersionId, '僅使用明確資料：禁止預估')
        : structuredClone(value),
    ]),
  );
  const p = summarizeProvenance(filtered, Object.keys(filtered), version);
  const blockingUnknowns = [
    ...new Set([
      ...p.blockingUnknowns,
      ...issues,
      ...(onlyExplicit ? extraEstimates : []),
    ]),
  ];
  const estimatedDependencies = [
    ...new Set([
      ...p.estimatedDependencies,
      ...(!onlyExplicit ? extraEstimates : []),
    ]),
  ];
  return {
    dependencies: filtered,
    provenance: {
      ...p,
      canCalculate: blockingUnknowns.length === 0,
      containsEstimates: estimatedDependencies.length > 0,
      blockingUnknowns,
      estimatedDependencies,
      label: blockingUnknowns.length
        ? '無法計算'
        : estimatedDependencies.length
          ? '包含預估資料'
          : '明確資料',
    },
  };
}
function sumRawValues(values: readonly number[]) {
  // Align the supplied decimal representations before adding. Convert once at the
  // result boundary so each contribution retains the precision of its source.
  const parts = values.map((value) => {
    const [mantissa, exponent = '0'] = value.toString().split('e');
    const [whole, fraction = ''] = mantissa.split('.');
    return {
      coefficient: BigInt(whole + fraction),
      exponent: Number(exponent) - fraction.length,
    };
  });
  const exponent = Math.min(0, ...parts.map((part) => part.exponent));
  const total = parts.reduce(
    (accumulator, part) =>
      accumulator + part.coefficient * 10n ** BigInt(part.exponent - exponent),
    0n,
  );
  return Number(total.toString() + 'e' + exponent);
}

export function sumContributions(
  contributions: Contribution[],
  version: string,
  onlyExplicit: boolean,
  issues: string[],
): DerivedValue {
  const traced = traceValues(
    Object.fromEntries(contributions.map((c) => [c.id, c.value])),
    version,
    onlyExplicit,
    issues,
  );
  const total = traced.provenance.canCalculate
    ? sumRawValues(
        Object.values(traced.dependencies).map((value) => value.value!),
      )
    : null;
  if (total !== null && !Number.isFinite(total)) {
    traced.provenance.canCalculate = false;
    traced.provenance.blockingUnknowns.push('屬性加總超出有限數值範圍');
    traced.provenance.label = '無法計算';
  }
  const value = traced.provenance.canCalculate ? total : null;
  return {
    ...traced,
    value,
    status:
      value === null
        ? 'UNKNOWN'
        : traced.provenance.containsEstimates
          ? 'ESTIMATED'
          : 'EXPLICIT',
  };
}
export function aggregateStats(request: EngineRequest): Aggregation {
  const issues: string[] = [];
  const warnings: string[] = [];
  const { build, character, release } = request;
  const result: Aggregation = {
    gameVersionId: character.gameVersionId,
    stats: {},
    issues,
    warnings,
  };
  if (
    !BuildSchema.safeParse(build).success ||
    !CharacterSchema.safeParse(character).success ||
    (release && !GameDataReleaseSchema.safeParse(release).success)
  ) {
    issues.push('輸入資料契約無效');
    return result;
  }
  if (!Number.isFinite(Date.parse(request.evaluatedAt))) {
    issues.push('計算日期無效');
    return result;
  }
  if (!release || release.version.id !== character.gameVersionId) {
    issues.push('缺少相同版本的資料包');
    return result;
  }
  const version = release.version.id;
  if (build.characterId !== character.id) issues.push('配置不屬於此角色');
  if (
    character.level === null ||
    !release.version.availableLevels.includes(character.level)
  )
    issues.push('缺少合法角色等級');
  if (!release.paths.some((p) => p.id === character.pathId))
    issues.push('流派不屬於此版本');
  if (build.panelMode === 'UNKNOWN') issues.push('尚未確認面板是否包含裝備');
  if (new Set(build.stats.map((s) => s.statId)).size !== build.stats.length)
    issues.push('面板有重複屬性');
  if (new Set(build.equipmentIds).size !== build.equipmentIds.length)
    issues.push('配置重複引用裝備');
  if (
    build.innerWays.length ||
    build.mysticSkillIds.length ||
    build.talentIds.length
  )
    issues.push('已配置心法／奇術／天賦尚缺效果規則，不可省略其影響');
  for (const stat of build.stats) {
    if (!release.stats.some((s) => s.id === stat.statId))
      issues.push('面板屬性未定義：' + stat.statId);
  }
  const contributions = new Map<string, Contribution[]>();
  for (const stat of release.stats) {
    contributions.set(
      stat.id,
      stat.equipmentContributionOnly
        ? []
        : [
            {
              id: 'panel:' + stat.id,
              label:
                build.panelMode === 'EQUIPMENT_INCLUDED'
                  ? '已含裝備面板'
                  : '角色基礎面板',
              value:
                build.stats.find((s) => s.statId === stat.id)?.value ??
                unknown(version, '缺少明確面板值，不能假設基礎為0'),
            },
          ],
    );
  }
  if (build.panelMode === 'EQUIPMENT_INCLUDED') {
    warnings.push(
      '使用已含裝備的面板，未再次加上裝備數值；裝備清單及其未知值不參與本次屬性合成',
    );
  } else if (build.panelMode === 'BASE_ONLY') {
    const slots = new Set<string>();
    const setGroups = new Map<string, Map<string, Set<string>>>();
    const arena: { effectId: string; quality: string }[] = [];
    for (const id of [...build.equipmentIds].sort()) {
      const matches = request.equipment.filter((e) => e.id === id);
      const item = matches.length === 1 ? matches[0] : undefined;
      if (!item || !EquipmentInstanceSchema.safeParse(item).success) {
        issues.push('裝備缺失、重複或契約無效：' + id);
        continue;
      }
      if (item.gameVersionId !== version) {
        issues.push('裝備版本不符：' + id);
        continue;
      }
      const slot = archerySlot(item.slotId) ?? item.slotId;
      const definitions = release.equipment.filter(
        (d) =>
          (item.definitionId === undefined || d.id === item.definitionId) &&
          (release.equipmentDevelopment ||
            item.setId === undefined ||
            d.setId === item.setId) &&
          (!item.affixLayout ||
            (d.loadout?.equipmentLevel ?? d.requiredLevel) ===
              item.equipmentLevel) &&
          (archerySlot(d.slotId) ?? d.slotId) === slot &&
          d.tierId === item.tierId &&
          d.quality === item.quality,
      );
      const definition = definitions.length === 1 ? definitions[0] : undefined;
      const role = definition?.loadout?.slot;
      const physicalSlot = equipmentLoadoutSlot(slot, build.weaponHands?.[id]);
      const loadoutSlot =
        physicalSlot === slot
          ? (archerySlot(slot) ?? archerySlot(role) ?? role ?? slot)
          : physicalSlot;
      if (!loadoutSlot || slots.has(loadoutSlot)) {
        issues.push('裝備部位未知或重複：' + id);
        continue;
      }
      slots.add(loadoutSlot);
      const group = equipmentSetGroup(slot);
      const rangedRole = archerySlot(role);
      const setGroup = rangedRole ? 'LOADOUT_RANGED' : group;
      const setId =
        (group === 'ARCHERY' && !rangedRole) || release.equipmentDevelopment
          ? (item.setId ?? definition?.setId)
          : definition?.setId;
      if (setId) {
        const byGroup = setGroups.get(setId) ?? new Map<string, Set<string>>();
        const members = byGroup.get(setGroup) ?? new Set<string>();
        members.add(loadoutSlot);
        byGroup.set(setGroup, members);
        setGroups.set(setId, byGroup);
      }
      if (group === 'ARCHERY') continue;
      if (item.arenaEffectId && item.quality)
        arena.push({ effectId: item.arenaEffectId, quality: item.quality });
      const resolved = resolveEquipment(item, release, {
        onlyExplicit: request.onlyExplicit || item.onlyExplicit === true,
        estimatedAt: request.evaluatedAt,
      });
      warnings.push(...resolved.warnings);
      if (resolved.equipment.validation.status === 'INVALID')
        issues.push('裝備不合法：' + id);
      else if (
        resolved.equipment.validation.status === 'UNVERIFIED' &&
        !resolved.canSimulateKnownValues
      )
        warnings.push(
          '裝備 ' + id + ' 尚未通過完整合法性驗證；本次只作數值預覽',
        );
      if (definitions.length !== 1)
        issues.push('缺少唯一裝備定義，無法確認屬性完整性：' + id);
      if (definition?.requiredLevel === null)
        issues.push('裝備等級門檻未知：' + id);
      if (
        definition?.requiredLevel !== undefined &&
        definition.requiredLevel !== null &&
        (character.level === null || character.level < definition.requiredLevel)
      )
        issues.push('角色未達裝備等級門檻：' + id);
      for (const base of resolved.equipment.effectiveBaseStats ?? []) {
        if (!contributions.has(base.statId)) {
          issues.push('裝備基礎屬性未定義：' + base.statId);
          continue;
        }
        contributions.get(base.statId)!.push({
          id: 'gear:' + id + ':base:' + base.statId,
          label: (item.name ?? id) + ' 基礎屬性',
          value: base.value,
        });
      }
      for (const [index, affix] of resolved.equipment.affixes.entries()) {
        if (index === 5 && item.arenaEffectId) continue;
        const def = release.affixes.find((a) => a.id === affix.affixId);
        if (!def || !contributions.has(def.statId)) {
          issues.push('缺少詞條屬性對應：' + affix.affixId);
          continue;
        }
        contributions.get(def.statId)!.push({
          id:
            'gear:' +
            id +
            ':affix:' +
            affix.affixId +
            (item.affixLayout ? ':' + (index + 1) : ''),
          label: (item.name ?? id) + ' 詞條 ' + def.name,
          value: affix.effective,
        });
      }
    }
    if (request.combatMode === 'PVP')
      result.arenaEffects = resolveArenaEffects(arena, 'PVP');
    for (const [id, groups] of setGroups) {
      const set = release.equipmentSets?.find((s) => s.id === id);
      const logicalRanged = groups.get('LOADOUT_RANGED');
      groups.delete('LOADOUT_RANGED');
      if (logicalRanged?.size === 1)
        warnings.push('弓箭與射玦尚未配成同套，未計入套裝件數：' + id);
      if (logicalRanged?.size === 2 && set?.group === 'ARCHERY')
        groups.set('ARCHERY', logicalRanged);
      if (set && !set.group) {
        const main = [
          ...(groups.get('MAIN_HAND_ACCESSORY') ?? []),
          ...(groups.get('ARMOR') ?? []),
        ];
        groups.delete('MAIN_HAND_ACCESSORY');
        groups.delete('ARMOR');
        if (logicalRanged?.size === 2) main.push('ranged-pair');
        if (main.length) groups.set('LEGACY', new Set(main));
      }
      for (const [group, members] of groups) {
        if (set?.group && set.group !== group) continue;
        if (group === 'ARCHERY') {
          if (members.size !== 2) continue;
          if (set?.group !== group) {
            issues.push('缺少同版本弓箭配對套裝效果：' + id);
            continue;
          }
        }
        if (!set?.verified) {
          issues.push('套裝完整效果未驗證：' + id);
          continue;
        }
        if (members.size >= 4 && set.pveFourPiece) {
          result.outgoingFourPiece ??= [];
          result.outgoingFourPiece.push(set.pveFourPiece);
        }
        for (const bonus of set.bonuses) {
          if (
            bonus.pieces > members.size ||
            (group === 'ARCHERY' && bonus.pieces !== 2)
          )
            continue;
          if (
            bonus.effectiveLevel != null &&
            (character.level === null || character.level < bonus.effectiveLevel)
          )
            continue;
          result.activeSets ??= [];
          result.activeSets.push({
            id,
            name: set.name,
            count: members.size,
            threshold: bonus.pieces,
            effectiveLevel: bonus.effectiveLevel,
          });
          for (const stat of bonus.stats) {
            contributions.get(stat.statId)?.push({
              id:
                'set:' +
                id +
                ':' +
                (groups.size > 1 ? group + ':' : '') +
                bonus.pieces +
                ':' +
                stat.statId,
              label: set.name + ' ' + bonus.pieces + '件',
              value: stat.value,
            });
          }
        }
      }
    }
  }
  for (const stat of release.stats) {
    const list = contributions.get(stat.id)!;
    result.stats[stat.id] = {
      statId: stat.id,
      unit: stat.unit,
      contributions: structuredClone(list),
      ...sumContributions(list, version, request.onlyExplicit, issues),
    };
  }
  return result;
}
