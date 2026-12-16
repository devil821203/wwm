import { GameDataReleaseSchema, type ResolvedValue } from '@wwm/game-data';
import snapshot from '../../../../../data/staging/equipment-affixes/global-dashboard-reference.json';

export const dashboardVersion = 'global-dashboard-catalog-v1';
export const dashboardSource = 'official-dashboard';
const referenceSource = 'where-builds-meet-reference';
const updatedAt = '2026-12-16T00:00:00Z';
export const reference = snapshot as {
  commit: string;
  files: Record<string, string>;
  bases: Record<string, Record<string, Record<string, Record<string, number>>>>;
  baseAttributeKeys: Record<string, string>;
  affixes: Record<string, number[]>;
  caps: Record<
    string,
    { affix: Record<string, number>; attunement: Record<string, number> }
  >;
  attunements: Record<string, { name: string; ratio: boolean; armor: boolean }>;
  martialArts: Record<string, string>;
  innerWays: Record<string, string>;
};
export const affixKeys = new Map(
  Object.entries(reference.affixes).flatMap(([key, ids]) =>
    ids.map((id) => [String(id), key] as const),
  ),
);
export const officialSlots = {
  '1': ['mainWeapon', 'sword', '主武器', 'weapon'],
  '2': ['offWeapon', 'spear', '副武器', 'weapon'],
  '3': ['head', 'helmet', '頭盔', 'head'],
  '4': ['chest', 'chestpiece', '衣服', 'chest'],
  '5': ['legs', 'greaves', '脛甲', 'legs'],
  '8': ['wrist', 'bracer', '腕甲', 'wrist'],
  '9': ['archeryJade', '', '射玦', 'archery-ring'],
  '10': ['ring', 'disc', '環', 'ring'],
  '11': ['pendant', 'pendant', '佩', 'pendant'],
  '21': ['bow', '', '弓箭', 'bow'],
} as const;
export const dashboardDefinitionId = (
  slot: string,
  level: string | number,
  quality: string,
) => `dashboard-${slot.toLowerCase()}-${level}-${quality}`;

const names: Record<string, [id: string, name: string]> = {
  minPhys: ['min-physical-attack', '最小外功攻擊'],
  maxPhys: ['max-physical-attack', '最大外功攻擊'],
  maxHp: ['max-hp', '氣血最大值'],
  physicalDefense: ['physical-defense', '外功防禦'],
  precision: ['precision-rate', '精準率'],
  crit: ['critical-rate', '會心率'],
  affinity: ['affinity-rate', '會意率'],
  power: ['power', '勁'],
  agility: ['agility', '敏'],
  momentum: ['momentum', '勢'],
  body: ['body', '體'],
  defense: ['defense', '御'],
  allMartialArts: ['all-martial-arts-boost', '全武學增效'],
  swordDmgBoost: ['sword-martial-arts-boost', '劍武學增傷'],
  spearDmgBoost: ['spear-martial-arts-boost', '槍武學增傷'],
  physicalPenetration: ['physical-penetration', '外功穿透'],
  formlessPenetration: ['formless-penetration', '無相穿透'],
  vsBossDmg: ['combat-boost-against-boss-units', '對首領單位增傷'],
  vsPlayerDmg: ['boost-vs-player-units', '對玩家單位增效'],
  minBellstrike: ['min-bellstrike-attack', '最小鳴金攻擊'],
  maxBellstrike: ['max-bellstrike-attack', '最大鳴金攻擊'],
  minVoidAttack: ['min-formless-attack', '最小無相攻擊'],
  maxVoidAttack: ['max-formless-attack', '最大無相攻擊'],
  namelessSwordChargedBoost: [
    'nameless-sword-charged-skill-dmg-boost',
    '無名劍法・蓄力技增傷',
  ],
};
export const statId = (key: string) =>
  names[key]?.[0] ??
  key.replace(/[A-Z]/g, (letter) => '-' + letter.toLowerCase());
export const statName = (key: string) =>
  names[key]?.[1] ??
  reference.attunements[key]?.name ??
  key.replace(/([A-Z])/g, ' $1');
export function isRatio(key: string) {
  return (
    reference.attunements[key]?.ratio ??
    (key.endsWith('Boost') ||
      [
        'precision',
        'crit',
        'affinity',
        'allMartialArts',
        'vsBossDmg',
        'vsPlayerDmg',
      ].includes(key))
  );
}
const keys = [
  ...new Set([...Object.keys(reference.affixes), 'maxHp', 'physicalDefense']),
];
export const statsById = new Map(keys.map((key) => [statId(key), key]));

export function dashboardValue(value: number, note: string): ResolvedValue {
  return {
    gameVersionId: dashboardVersion,
    status: 'RECORDED',
    value,
    note,
    sourceIds: [dashboardSource],
  };
}
export function referenceValue(value: number, note: string): ResolvedValue {
  return {
    gameVersionId: dashboardVersion,
    status: 'ESTIMATED',
    value,
    note,
    sourceIds: [referenceSource],
    formulaId: 'reference-catalog-value',
    modelVersion: reference.commit.slice(0, 12),
    estimatedAt: updatedAt,
    inputs: { reference: value },
  };
}
export function referenceCap(
  tier: number | undefined,
  key: string,
  armor: boolean,
) {
  const caps = tier ? reference.caps[tier] : undefined;
  const attunement = reference.attunements[key];
  if (attunement?.armor && !armor) return;
  if (attunement && !attunement.armor && armor) return;
  return (
    caps?.affix[key] ??
    caps?.attunement[key] ??
    (attunement?.armor && attunement.ratio ? caps?.attunement.armor : undefined)
  );
}

export const dashboardCatalog = GameDataReleaseSchema.parse({
  schemaVersion: '1.0.0',
  purpose: 'GAME_DATA',
  equipmentEvidence: 'OFFICIAL_DASHBOARD',
  version: {
    id: dashboardVersion,
    label: '國際服官方角色匯入 · 裝備快照',
    region: 'GLOBAL',
    availableLevels: [],
    levelCap: null,
  },
  paths: [
    {
      id: 'official-dashboard-profile',
      zhTW: '官方角色快照',
      en: 'Dashboard profile',
      martialArts: ['未知', '未知'],
      role: 'DPS',
      mechanicsHint: [],
      translationVerified: false,
      formulaStatus: 'UNKNOWN',
      gameVersionId: dashboardVersion,
      martialArtIds: [],
      formulaIds: [],
    },
  ],
  martialArts: [],
  skills: [],
  equipment: Object.values(officialSlots).flatMap(
    ([slot, category, name, slotId]) =>
      Object.entries(reference.bases[category] ?? {}).flatMap(
        ([level, variants]) =>
          Object.entries(variants ?? {}).map(([color, base]) => {
            const quality = color === 'Gold' ? 'gold' : 'purple';
            return {
              id: dashboardDefinitionId(slot, level, quality),
              gameVersionId: dashboardVersion,
              name,
              slotId,
              tierId: 'official-tier-' + level,
              quality,
              requiredLevel: null,
              allowedAffixIds: keys.map(statId),
              baseStats: Object.entries(base).map(([key, amount]) => ({
                statId: statId(key),
                value: referenceValue(amount, '同階同品質固定基礎屬性參考'),
              })),
            };
          }),
      ),
  ),
  affixCaps: [],
  stats: keys.map((key) => ({
    id: statId(key),
    name: statName(key),
    gameVersionId: dashboardVersion,
    unit: isRatio(key) ? 'ratio' : 'flat',
    description: '國際服角色控制台詞條',
  })),
  affixes: keys.map((key) => ({
    id: statId(key),
    statId: statId(key),
    name: statName(key),
    gameVersionId: dashboardVersion,
  })),
  sources: [
    {
      id: dashboardSource,
      gameVersionId: dashboardVersion,
      region: 'GLOBAL',
      title: '國際服官方角色控制台',
      licenseStatus: 'MANUAL_ONLY',
      confidence: 'OFFICIAL',
      url: 'https://www.wherewindsmeetgame.com/m/2025h5sjgj/en/',
      retrievedAt: updatedAt,
      rawHash:
        '65c58f8d46a96bd453f5b5420152398485d022ea9be1fd68f24b90851a92816b',
    },
    {
      id: referenceSource,
      gameVersionId: dashboardVersion,
      region: 'GLOBAL',
      title: 'Where Builds Meet 裝備對照表',
      licenseStatus: 'UNKNOWN',
      confidence: 'COMMUNITY',
      url:
        'https://github.com/greydust/where-builds-meet/tree/' +
        reference.commit +
        '/data',
      retrievedAt: updatedAt,
      rawHash: reference.files['data/stat.json'],
    },
  ],
  formulas: [
    {
      id: 'reference-catalog-value',
      gameVersionId: dashboardVersion,
      formulaVersion: reference.commit.slice(0, 12),
      implementationId: 'reference-identity',
      parameters: {},
    },
  ],
});
