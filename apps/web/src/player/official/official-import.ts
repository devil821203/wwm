import type {
  Build,
  EquipmentInstance,
  PlayerArchive,
  ResolvedValue,
} from '@wwm/game-data';
import { review100 } from '../../loadout/review-100';
import {
  affixKeys,
  dashboardCatalog,
  dashboardDefinitionId,
  dashboardSource,
  dashboardValue,
  dashboardVersion,
  isRatio,
  officialSlots,
  reference,
  referenceCap,
  referenceValue,
  statId,
} from './official-reference';

type JsonRecord = Record<string, unknown>;
const suffixes: Record<string, string> = {
  '1': '玉斗',
  '2': '易相',
  '3': '飛隼',
  '7': '時雨',
  '44': '飲羽',
  '45': '驚弦',
  '46': '追影',
};
const record = (value: unknown): JsonRecord | undefined =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as JsonRecord)
    : undefined;
const number = (value: unknown) => {
  if (
    typeof value !== 'number' &&
    (typeof value !== 'string' || !/^-?\d+(?:\.\d+)?$/.test(value.trim()))
  )
    return;
  const numeric = Number(value);
  if (Number.isFinite(numeric) && numeric >= 0) return numeric;
};
const rank = (value: unknown) => {
  const numeric = number(value);
  return Number.isSafeInteger(numeric) ? numeric : undefined;
};
const id = (value: unknown) => {
  const text =
    typeof value === 'string'
      ? value
      : Number.isSafeInteger(value)
        ? String(value)
        : '';
  return /^\d{1,30}$/.test(text) && !/^0+$/.test(text) ? text : undefined;
};
const label = (value: unknown) =>
  typeof value === 'string'
    ? value.trim().slice(0, 75) || undefined
    : undefined;
const unresolved = (reason: string): ResolvedValue => ({
  gameVersionId: dashboardVersion,
  status: 'UNKNOWN',
  value: null,
  reason,
});

function grade(value: unknown) {
  if (typeof value !== 'string' && typeof value !== 'number') return;
  const name = String(value).trim().toLowerCase();
  if (['5', 'gold', 'legendary'].includes(name)) return 'gold' as const;
  if (['4', 'purple', 'epic'].includes(name)) return 'purple' as const;
}
function baseAttributes(value: unknown) {
  const bases = new Map<string, number>();
  for (const [key, raw] of Object.entries(record(value) ?? {})) {
    const mapped = reference.baseAttributeKeys[key] ?? affixKeys.get(key);
    const stat = mapped === 'physDef' ? 'physicalDefense' : mapped;
    const amount = number(raw);
    if (stat && amount !== undefined) bases.set(stat, amount);
  }
  return bases;
}
function signature(
  category: string,
  bases: Map<string, number>,
  tier?: number,
  quality?: string,
) {
  const candidates = Object.entries(reference.bases[category] ?? {}).flatMap(
    ([stage, variants]) =>
      Object.entries(variants ?? {}).flatMap(([color, expected]) => {
        const level = Number(stage);
        const rarity = grade(color);
        return rarity &&
          (!tier || tier === level) &&
          (!quality || quality === rarity) &&
          Object.keys(expected).length > 0 &&
          Object.entries(expected).every(
            ([key, value]) => bases.get(key) === value,
          )
          ? [{ level, rarity }]
          : [];
      }),
  );
  return candidates.length === 1 ? candidates[0] : undefined;
}
function affixRows(value: unknown) {
  return (Array.isArray(value) ? value.slice(0, 12) : []).flatMap(
    (entry, index) => {
      const row = record(entry);
      const tuple = Array.isArray(entry)
        ? entry
        : (row?.equipmentDetails ?? row?.baseAffix);
      if (!Array.isArray(tuple)) return [];
      const officialId = id(tuple[0]);
      const amount = number(tuple[1]);
      return officialId && amount !== undefined
        ? [{ position: index + 1, id: officialId, value: amount }]
        : [];
    },
  );
}
function profileEntry(
  value: unknown,
  known: Record<string, string>,
  level?: unknown,
) {
  const officialId = id(value);
  return officialId
    ? { officialId, name: known[officialId], rank: rank(level) }
    : null;
}

export const maxOfficialJsonLength = 512_000;
export function previewOfficialImport(
  text: string,
  makeId: () => string = () => crypto.randomUUID(),
  now = new Date().toISOString(),
) {
  if (text.length > maxOfficialJsonLength)
    throw Error('角色 JSON 超過可匯入大小。');
  let input: JsonRecord | undefined;
  try {
    input = record(JSON.parse(text));
  } catch {
    throw Error('請貼上有效的官方角色 JSON。');
  }
  if (
    !input ||
    (input.source !== undefined &&
      (input.source !== 'wwm-dashboard' || (input.v !== 1 && input.v !== 2))) ||
    input.success === false ||
    input.status === false
  )
    throw Error('官方角色資料無效或尚未登入。');
  const role = record(input.roleInfo) ?? record(input.data) ?? input;
  const detailed = record(role.wearEquipsDetailed);
  if (!detailed) throw Error('JSON 缺少官方裝備欄位 wearEquipsDetailed。');
  const capturedAt =
    typeof input.capturedAt === 'string' &&
    Number.isFinite(Date.parse(input.capturedAt))
      ? new Date(input.capturedAt).toISOString()
      : now;
  const warnings: string[] = [];
  const equipment: EquipmentInstance[] = [];
  const weaponHands: NonNullable<Build['weaponHands']> = {};
  for (const [slotNumber, [slot, category, name, slotId]] of Object.entries(
    officialSlots,
  )) {
    const gear = record(detailed[slotNumber]);
    const details = record(gear?.exVo);
    const listed = record(role.wearEquips)?.[slotNumber];
    const catalogId = id(gear?.itemId ?? details?.itemId ?? listed);
    if (!details && !catalogId) continue;
    const suffixId = id(details?.suffix ?? gear?.suffix);
    const set = review100.equipmentSets?.find(
      (entry) =>
        entry.name === suffixes[suffixId ?? ''] &&
        entry.applicableSlots?.includes(slot),
    );
    const bases = baseAttributes(details?.baseAttrs);
    const tier =
      rank(
        details?.gearTier ??
          details?.gearLevel ??
          details?.tier ??
          details?.level ??
          gear?.gearTier ??
          gear?.gearLevel ??
          gear?.tier ??
          gear?.level,
      ) || undefined;
    const quality = grade(
      details?.quality ??
        details?.rarity ??
        details?.star ??
        gear?.quality ??
        gear?.rarity ??
        gear?.star,
    );
    const match = signature(category, bases, tier, quality);
    const equipmentLevel = tier ?? match?.level;
    const rarity = quality ?? match?.rarity ?? null;
    const definitionId =
      equipmentLevel && rarity
        ? dashboardCatalog.equipment.find(
            (definition) =>
              definition.id ===
              dashboardDefinitionId(slot, equipmentLevel, rarity),
          )?.id
        : undefined;
    const armor = ['head', 'chest', 'wrist', 'legs'].includes(slot);
    const rawAffixes = affixRows(details?.baseAffixes);
    const itemId = makeId();
    if (slot === 'mainWeapon' || slot === 'offWeapon')
      weaponHands[itemId] = slot === 'mainWeapon' ? 'MAIN' : 'OFF';
    if (category && (!equipmentLevel || !rarity))
      warnings.push(name + '的裝備階級或品質未知，已保留官方數值。');
    if (suffixId && !set)
      warnings.push(name + '的套裝代碼 ' + suffixId + ' 尚未對照。');
    const affixes: EquipmentInstance['affixes'] = [];
    const finalPosition = Array.isArray(details?.baseAffixes)
      ? details.baseAffixes.length
      : 0;
    for (const row of rawAffixes) {
      const key = affixKeys.get(row.id);
      const attunement = key ? reference.attunements[key] : undefined;
      if (
        !category ||
        !key ||
        (attunement &&
          (row.position < 2 ||
            row.position !== finalPosition ||
            attunement.armor !== armor))
      ) {
        if (category)
          warnings.push(name + '的詞條 ID ' + row.id + ' 僅保留原始值。');
        continue;
      }
      const amount =
        isRatio(key) && row.value > 1 ? row.value / 100 : row.value;
      const current = dashboardValue(
        amount,
        '官方詞條 ' + row.id + '，位置 ' + row.position,
      );
      const cap = referenceCap(equipmentLevel, key, armor);
      affixes.push({
        affixId: statId(key),
        valueMode: 'MANUAL',
        current,
        effective: current,
        maximum:
          cap === undefined
            ? unresolved('缺同階參考上限')
            : referenceValue(cap, '同階社群裝備參考上限，適用調律階段未核實'),
      });
    }
    const baseStats = [...bases].map(([key, amount]) => ({
      statId: statId(key),
      value: dashboardValue(amount, '官方裝備基礎屬性'),
    }));
    if (!bases.size && equipmentLevel && rarity && category) {
      const estimate =
        reference.bases[category]?.[equipmentLevel]?.[
          rarity === 'gold' ? 'Gold' : 'Purple'
        ];
      for (const [key, value] of Object.entries(estimate ?? {}))
        baseStats.push({
          statId: statId(key),
          value: referenceValue(value, '同階同品質固定基礎屬性參考'),
        });
    }
    const relay =
      details?.isRelayed ??
      details?.relayed ??
      details?.relaying ??
      gear?.isRelayed ??
      gear?.relayed ??
      gear?.relaying;
    const chengYin =
      relay === true || relay === 1 || relay === '1' || relay === 'true'
        ? true
        : relay === false || relay === 0 || relay === '0' || relay === 'false'
          ? false
          : null;
    equipment.push({
      id: itemId,
      name,
      gameVersionId: dashboardVersion,
      equipmentLevel,
      definitionId,
      quality: rarity,
      slotId,
      tierId: equipmentLevel ? 'official-tier-' + equipmentLevel : null,
      setId: set?.id,
      isChengYin: chengYin === true,
      tuningStage: rank(details?.tuningStage ?? gear?.tuningStage) ?? null,
      creationMethod: 'OFFICIAL_IMPORT',
      evidenceIds: [dashboardSource],
      baseStats,
      effectiveBaseStats: baseStats,
      affixes,
      validation: {
        status: 'UNVERIFIED',
        reasons: ['官方裝備實例，完整生成規則另行核實'],
      },
      officialImport: {
        slot,
        slotId,
        catalogId,
        suffixId,
        capturedAt,
        equipmentLevel,
        quality: rarity,
        chengYin,
        affixIds: rawAffixes,
      },
    });
  }
  if (!equipment.length) throw Error('未找到可辨識的官方裝備部位。');
  const characterId = makeId();
  const name = label(role.roleName ?? role.name) ?? '官方匯入角色';
  const character = {
    id: characterId,
    name,
    pathId: 'official-dashboard-profile',
    gameVersionId: dashboardVersion,
    level: null,
    realm: label(role.serverName) ?? '國際服',
    createdAt: now,
    updatedAt: now,
  };
  const xinfa = record(role.xinfaInfo);
  const mysticRanks = record(role.battleQsLevel);
  const mystic = Array.isArray(role.battleQs)
    ? role.battleQs
    : Object.values(record(role.battleQs) ?? {});
  const build: Build = {
    id: makeId(),
    characterId,
    name: name + ' · 官方配裝',
    panelMode: 'UNKNOWN',
    stats: [],
    equipmentIds: equipment.map((item) => item.id),
    weaponHands,
    martialArts: [],
    innerWays: [],
    mysticSkillIds: [],
    talentIds: [],
    notes: '官方角色快照。人物基礎／完整面板、武庫與戰鬥公式需另有版本資料。',
    createdAt: now,
    updatedAt: now,
    officialProfile: {
      capturedAt,
      level: rank(role.level ?? role.roleLevel) || undefined,
      cultivation: number(role.xiuWeiKungFu),
      martialArts: [
        profileEntry(
          role.kongfuMain,
          reference.martialArts,
          role.kongMainLevel,
        ),
        profileEntry(role.kongfuSub, reference.martialArts, role.kongSubLevel),
      ],
      innerWays: (Array.isArray(role.passiveSlots)
        ? role.passiveSlots.slice(0, 4)
        : []
      ).map((value) =>
        profileEntry(
          value,
          reference.innerWays,
          record(xinfa?.[id(value) ?? ''])?.rank,
        ),
      ),
      mysticSkills: mystic.slice(0, 12).flatMap((value) => {
        const officialId = id(value);
        return officialId
          ? [{ officialId, rank: rank(mysticRanks?.[officialId]) }]
          : [];
      }),
    },
  };
  const archive: PlayerArchive = {
    format: 'WWM_PLAYER_ARCHIVE',
    schemaVersion: '1.0.0',
    exportedAt: now,
    characters: [character],
    builds: [build],
    equipment,
    overrides: [],
    dataReleases: [dashboardCatalog],
  };
  return {
    archive,
    character,
    build,
    equipment,
    warnings: [...new Set(warnings)],
  };
}
