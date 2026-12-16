import {
  GameDataReleaseSchema,
  type GameDataRelease,
  type ResolvedValue,
} from '@wwm/game-data';
import pack from '../../../../data/staging/external-comparison-2026-11-27/equipment.json' with { type: 'json' };
import caps from '../../../../data/staging/equipment-affixes/100.json' with { type: 'json' };
import type { LoadoutSlot } from './loadout-history';

// This local projection is never registered as an imported release. A matching
// version string from a backup must not grant permission to use unverified rules.
const gameVersionId = 'review-100-20261216';
const date = '2026-12-16T10:53:00+08:00';
const external = 'equipment-20261127',
  shots = 'caps-20261201',
  observed = 'gear-20261119';
const sourceIds = [external, shots, observed];
const sources: GameDataRelease['sources'] = [
  [
    external,
    'equipment.json · items / communityReference',
    '93d5a3211145566ae4371ca14fc37ea30fda2ba3ab49073284c0f7b90475cea2',
    'data/staging/external-comparison-2026-11-27/equipment.json',
  ],
  [
    shots,
    '100.json · 滿值與適用部位',
    '03302ec935b0563c38193107118d799d8858662d98ca026274957870b5aeba1d',
    'data/staging/equipment-affixes/100.json',
  ],
  [
    observed,
    '玩家裝備截圖 · 96 / 100 階',
    '571f6760ee09cbb889f72dd089a87613c7089e93888bf4e588041f4d531528d3',
    'equiement-recognition.md',
  ],
].map(([id, title, rawHash, path]) => ({
  id,
  title,
  rawHash,
  gameVersionId,
  region: 'GLOBAL',
  licenseStatus: 'UNKNOWN',
  confidence: 'UNKNOWN',
  retrievedAt: date,
  url:
    'https://github.com/devil821203/wwm/blob/b4c587c21f4d0e8b1185acb6194b7e2c09e0371b/' +
    path,
}));
const labels: Record<string, string> = {
  'Max Physical Attack': '最大外功攻擊',
  'Min Physical Attack': '最小外功攻擊',
  'Max HP': '氣血最大值',
  'Physical Defense': '外功防禦',
  'Affinity Rate': '會意率',
  'Critical Rate': '會心率',
  'Precision Rate': '精準率',
  Power: '勁',
  Momentum: '勢',
  Agility: '敏',
  Body: '體',
  Defense: '御',
  'Max Bellstrike Attack': '最大鳴金攻擊',
  'Max Formless Attack': '最大無相攻擊',
  'Combat Boost Against Boss Units': '對首領單位增傷',
  'Boost Vs. Player Units': '對玩家單位增效',
  'All Martial Arts Boost': '全武學增效',
  'Physical Penetration': '外功穿透',
  'Nameless Sword Charged Skill DMG Boost': '無名劍法・蓄力技增傷',
};
const attack = 'Max Physical Attack',
  affinity = 'Affinity Rate',
  precision = 'Precision Rate',
  bell = 'Max Bellstrike Attack',
  skill = 'Nameless Sword Charged Skill DMG Boost',
  boss = 'Combat Boost Against Boss Units';
const idOf = (key: string) =>
  key.toLowerCase().replaceAll(' ', '-').replaceAll('.', '');
const unit = (key: string) => (/Rate|Boost/.test(key) ? 'ratio' : 'flat');
const unknown = (reason: string): ResolvedValue => ({
  gameVersionId,
  status: 'UNKNOWN',
  value: null,
  reason,
});
function recorded(value: number, source: string, note: string): ResolvedValue {
  return {
    gameVersionId,
    status: 'RECORDED',
    value,
    sourceIds: [source],
    note: '待審核 · ' + note,
  };
}
function projected(value: number, note: string): ResolvedValue {
  return {
    gameVersionId,
    status: 'ESTIMATED',
    value,
    formulaId: 'same-tier-reference',
    modelVersion: 'review-100-v1',
    estimatedAt: date,
    inputs: { reference: value },
    sourceIds: [external, observed],
    note,
  };
}
const sets: Record<string, string> = {
  yudou: '玉斗',
  hantian: '撼天',
  yixiang: '易相',
  yinyu: '飲羽',
};
const rows: [LoadoutSlot, string, string, number | null, string[]][] = [
  [
    'mainWeapon',
    '劍',
    'yudou',
    125,
    [attack, 'Momentum', affinity, 'Max Formless Attack'],
  ],
  [
    'offWeapon',
    '槍',
    'hantian',
    126,
    [attack, 'Critical Rate', 'Max Formless Attack', 'Momentum'],
  ],
  ['head', '頭盔', 'yixiang', null, [affinity, 'Momentum', attack, bell]],
  [
    'chest',
    '衣服',
    'yixiang',
    null,
    ['Momentum', affinity, 'Power', precision],
  ],
  ['wrist', '腕甲', 'yixiang', 121, [affinity, bell, boss, 'Power']],
  ['legs', '脛甲', 'yixiang', 122, [attack, boss, 'Momentum', affinity]],
  [
    'ring',
    '環',
    'yudou',
    123,
    ['Power', bell, 'All Martial Arts Boost', attack],
  ],
  [
    'pendant',
    '佩',
    'yudou',
    124,
    ['All Martial Arts Boost', 'Power', attack, bell],
  ],
  ['bow', '弓箭', 'yinyu', null, []],
  ['archeryJade', '射玦', 'yinyu', null, []],
];
function buildReview(): GameDataRelease {
  const release: GameDataRelease = {
    schemaVersion: '1.0.0',
    purpose: 'GAME_DATA',
    version: {
      id: gameVersionId,
      label: '100 階 · 本機候選（待審核）',
      region: 'GLOBAL',
      availableLevels: [100],
      levelCap: null,
    },
    paths: [],
    martialArts: [],
    skills: [],
    sources,
    formulas: [
      {
        id: 'same-tier-reference',
        gameVersionId,
        formulaVersion: 'review-100-v1',
        implementationId: 'reference-identity',
        parameters: {},
      },
    ],
    stats: Object.entries(labels).map(([key, name]) => ({
      gameVersionId,
      id: idOf(key),
      name,
      description: key,
      unit: unit(key),
    })),
    affixes: [],
    affixCaps: [],
    equipment: [],
    equipmentSets: Object.entries(sets).map(([id, name]) => ({
      id,
      name,
      gameVersionId,
      verified: false,
      sourceIds: [observed],
      bonuses: [],
    })),
  };
  for (const [slot, name, setId, index, preferred] of rows) {
    const item = pack.items.find(
      (i) =>
        i.sourceIndex === index &&
        i.rarity === 'Gold' &&
        i.baseFields['Gear Tier'] === 100,
    );
    const tierId = 'review-100-' + slot.toLowerCase();
    const baseStats: GameDataRelease['equipment'][number]['baseStats'] = [];
    if (item)
      for (const [key, value] of Object.entries(item.baseFields)) {
        if (labels[key] && typeof value === 'number')
          baseStats.push({
            statId: idOf(key),
            value: recorded(
              value,
              external,
              'items[' + index + '].baseFields · ' + key,
            ),
          });
      }
    if (slot === 'head' || slot === 'chest')
      for (const key of ['Max HP', 'Physical Defense']) {
        baseStats.push({
          statId: idOf(key),
          value:
            slot === 'head'
              ? projected(
                  key === 'Max HP' ? 6879 : 25,
                  '截圖 000939 同階同部位觀察值直接參照，品質待核',
                )
              : unknown('缺 100 階金色衣服基礎值'),
        });
      }
    const positions: string[][] = [];
    const add = (
      key: string,
      maximum: ResolvedValue,
      inherit?: ResolvedValue,
    ) => {
      const id = idOf(key);
      if (!release.affixes.some((a) => a.id === id))
        release.affixes.push({
          id,
          statId: id,
          name: labels[key],
          gameVersionId,
        });
      if (
        !release.affixCaps.some((c) => c.tierId === tierId && c.affixId === id)
      )
        release.affixCaps.push({
          id: tierId + '-' + id,
          gameVersionId,
          tierId,
          quality: 'gold',
          affixId: id,
          tuningStage: null,
          maximum,
          chengYinValue: inherit ?? unknown('無承音紀錄'),
          unit: unit(key),
          step: null,
          roundingRule: null,
        });
      return id;
    };
    if (preferred.length) {
      const fixed =
        slot === 'legs' ? precision : setId === 'yixiang' ? affinity : attack;
      const tuning: string[] = [];
      const initial: string[] = [];
      if (item) {
        for (const [pool, target] of [
          [item.tuningAffixes, tuning],
          [item.initialAffixes, initial],
        ] as const) {
          for (const line of pool) {
            if (!labels[line.stat] || line.max === null) continue;
            const note = 'items[' + index + '] · ' + line.stat;
            target.push(
              add(
                line.stat,
                recorded(line.max, external, note),
                line.relayed == null
                  ? undefined
                  : recorded(line.relayed, external, note + ' · relayed'),
              ),
            );
          }
        }
      } else if (slot === 'head' || slot === 'chest') {
        // Only observed positions, never project a 96-tier amount onto a 100-tier cap.
        for (const key of preferred) {
          const cap = caps.maxima.find((c) => c.affixes.includes(labels[key]));
          if (!cap || !caps.affixesBySlot[slot].includes(labels[key])) continue;
          tuning.push(
            add(
              key,
              recorded(
                cap.unit === '%'
                  ? Number(String(cap.value) + 'e-2')
                  : cap.value,
                shots,
                cap.screenshotAffix + ' · ' + labels[key],
              ),
            ),
          );
        }
        if (tuning.includes(idOf(fixed))) initial.push(idOf(fixed));
      }
      const order = (ids: string[], key: string) =>
        ids
          .slice()
          .sort((a, b) => Number(b === idOf(key)) - Number(a === idOf(key)));
      positions.push(
        order(initial, fixed),
        ...preferred.map((key) => order(tuning, key)),
      );
      const final = setId === 'yixiang' ? skill : 'Physical Penetration';
      const found = item?.attunements
        .filter((t) => t.category === 'PvE')
        .flatMap<{ name: string | null; max: number | null }>((t) => t.affixes)
        .find((a) => a.name === final);
      const amount =
        found?.max != null
          ? recorded(
              found.max,
              external,
              'items[' + index + '].attunements · ' + final,
            )
          : !item && (slot === 'head' || slot === 'chest')
            ? projected(
                Number(
                  String(
                    pack.communityReference.maxValues['指定武学技能增伤'],
                  ) + 'e-2',
                ),
                '社群指定武學技能增傷上限 × 0.01，依防具截圖映射無名劍蓄力，適用性待核',
              )
            : unknown('缺定音上限');
      positions.push([add(final, amount)]);
    }
    if (positions.some((pool) => !pool.length)) continue;
    release.equipment.push({
      id: tierId,
      name,
      slotId: slot.toLowerCase(),
      tierId,
      quality: 'gold',
      gameVersionId,
      requiredLevel: 100,
      setId,
      baseStats,
      allowedAffixIds: [...new Set(positions.flat())],
      legality: {
        verified: false,
        ruleVersion: gameVersionId,
        sourceIds,
        minAffixes: positions.length,
        maxAffixes: positions.length,
        tuningStages: [null],
        exclusionGroups: [],
      },
      loadout: {
        slot,
        equipmentLevel: 100,
        positions,
        sourceIds,
        tuningStage: null,
      },
    });
  }
  return GameDataReleaseSchema.parse(release);
}
export const review100 = buildReview();
export const reviewGaps =
  '待審核 · 遊戲版本、階段、下限與步進未知。頭盔品質與頭胸定音為預估值，衣服基礎未知。套裝沿用截圖，飲羽配對只見於 96 階。僅供草稿，未計入套裝效果與 DPS。';
