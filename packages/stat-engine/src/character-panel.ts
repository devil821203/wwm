import { aggregateStats, type EngineRequest } from './aggregate.js';
import { isEquipmentWeapon } from '@wwm/game-data';

const attributes = [
  ['原始屬性', ['體', '勁', '御', '敏', '勢', '氣血最大值', '真氣最大值']],
  [
    '衍生屬性',
    [
      '最小外功攻擊',
      '最大外功攻擊',
      '最小鳴金攻擊',
      '最大鳴金攻擊',
      '最小破竹攻擊',
      '最大破竹攻擊',
      '最小牽絲攻擊',
      '最大牽絲攻擊',
      '最小裂石攻擊',
      '最大裂石攻擊',
      '最小無相攻擊',
      '最大無相攻擊',
      '外功防禦',
      '外功穿透',
      '外功抗性',
      '鳴金穿透',
      '鳴金抗性',
      '破竹穿透',
      '破竹抗性',
      '牽絲穿透',
      '牽絲抗性',
      '裂石穿透',
      '裂石抗性',
      '無相穿透',
      '無相抗性',
      '精準率',
      '會心率',
      '會意率',
      '實算精準率',
      '實算會心率',
      '實算會意率',
      '直接會心率',
      '直接會意率',
      '會心傷害加成',
      '會意傷害加成',
    ],
  ],
  [
    '靜態增傷屬性',
    ['全武學增效', '全奇術增傷', '對首領單位增傷', '對玩家單位增效'],
  ],
] as const;

export function calculateCharacterPanel(request: EngineRequest) {
  const aggregate = aggregateStats(request);
  if (
    request.release?.equipmentDevelopment &&
    request.build.panelMode === 'BASE_ONLY' &&
    request.equipment.filter(
      (item) =>
        request.build.equipmentIds.includes(item.id) &&
        isEquipmentWeapon(item.slotId),
    ).length > 1
  ) {
    for (const id of ['min-physical-attack', 'max-physical-attack']) {
      const stat = aggregate.stats[id];
      if (!stat || stat.value === null) continue;
      stat.status = 'ESTIMATED';
      stat.provenance.containsEstimates = true;
      stat.provenance.estimatedDependencies.push(
        '開發版暫加總主副武器，實際基本攻擊取值規則待核',
      );
      stat.provenance.label = '包含預估資料';
    }
  }
  const baseByName = new Map(
    request.release?.stats.map((stat) => [stat.name, stat]),
  );
  const rows = attributes.flatMap(([group, names]) =>
    names.map((name) => {
      const def = baseByName.get(name);
      baseByName.delete(name);
      return {
        group: group as string,
        name: name as string,
        id: def?.id ?? name,
        result: def ? aggregate.stats[def.id] : undefined,
      };
    }),
  );
  for (const def of baseByName.values()) {
    const result = aggregate.stats[def.id];
    const scope = request.release?.affixes.find(
      (affix) => affix.statId === def.id,
    )?.equipmentScope;
    if (scope?.martialArtId && !result?.contributions.length) continue;
    rows.push({
      group: scope?.martialArtId ? '武學專屬效果' : '其他屬性',
      name: def.name,
      id: def.id,
      result,
    });
  }
  return {
    rows,
    activeSets: aggregate.activeSets ?? [],
    issues: aggregate.issues,
  };
}
