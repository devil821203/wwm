import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import weaponTypes from '../packages/game-data/src/weapon-types.json' with { type: 'json' };

const directory = 'data/staging/equipment-affixes/';
const read = (file) => JSON.parse(readFileSync(directory + file, 'utf8'));
const source = read('100-v4-review.json');
const catalog = read('100-attunements-v4.json');
const targetBuild = source.targetBuild;
const gameVersionId = 'global-100-1-0-334-64785-development-v2';
const date = '2026-12-08T00:00:00+08:00';
const model = 'issue-021-chengyin-v1';
const sourceId = 'issue-021-v4-user-evidence';
const base = { gameVersionId };
const intern = (prefix, name) =>
  prefix + '-' + createHash('sha256').update(name).digest('hex').slice(0, 16);
const recorded = (value, note) => ({
  ...base,
  status: 'RECORDED',
  value,
  sourceIds: [sourceId],
  note,
});
const unknown = (reason) => ({
  ...base,
  status: 'UNKNOWN',
  value: null,
  reason,
});
const estimated = (value, sourceValue, note) => ({
  ...base,
  status: 'ESTIMATED',
  value,
  sourceIds: [sourceId],
  formulaId: model,
  modelVersion: 'issue-021-v4',
  estimatedAt: date,
  inputs: { observation: sourceValue },
  note,
});
const statNames = new Map([
  ['最小外功攻擊', 'min-physical-attack'],
  ['最大外功攻擊', 'max-physical-attack'],
  ['氣血最大值', 'max-hp'],
  ['外功防禦', 'physical-defense'],
  ['精準率', 'precision-rate'],
  ['會心率', 'critical-rate'],
  ['會意率', 'affinity-rate'],
]);
const baseLabels = {
  minPhysicalAttack: '最小外功攻擊',
  maxPhysicalAttack: '最大外功攻擊',
  maxHp: '氣血最大值',
  physicalDefense: '外功防禦',
};
const armors = new Set(['head', 'chest', 'legs', 'wrist']);
const names = new Map();
const stat = (name, unit, equipmentContributionOnly = false) => {
  if (!names.has(name))
    names.set(name, {
      ...base,
      id: statNames.get(name) ?? intern('stat', name),
      name,
      unit,
      description: 'ISSUE-021 開發版屬性，識別碼為專案自建。',
      ...(equipmentContributionOnly ? { equipmentContributionOnly: true } : {}),
    });
  return names.get(name).id;
};
const caps = new Map();
const put = (
  name,
  maximum,
  minimum,
  unit,
  status,
  note,
  scope = 'NORMAL',
  allowedSlots,
) =>
  caps.set(name, {
    name,
    maximum,
    minimum,
    unit: unit ?? 'points',
    status,
    note,
    scope,
    allowedSlots,
  });
const v4 = source.review;
for (const entry of source.legacyMaxima) {
  for (const name of entry.affixes) {
    put(
      name,
      entry.value,
      null,
      entry.unit,
      'CONFIRMED',
      '早期 100 階玩家滿值截圖與使用者同系規則。',
      'NORMAL',
      ['對玩家單位增效', '對首領單位增傷'].includes(name)
        ? ['legs', 'wrist']
        : undefined,
    );
  }
}
for (const entry of v4.transferSeriesRules)
  for (const name of entry.affixes)
    put(
      name,
      entry.max,
      entry.min,
      entry.unit,
      entry.status,
      'V4 使用者同系等值與轉律範圍。',
    );
for (const entry of v4.transferEvidence.ranges)
  put(
    entry.affix,
    entry.max,
    entry.min,
    entry.unit,
    entry.status,
    'IMG_8408.webp。',
  );
for (const entry of v4.candidateMaxima) {
  const old = caps.get(entry.affix);
  const allowed =
    entry.affix === '劍武學增傷'
      ? ['sword']
      : entry.affix === '全武學增效'
        ? ['ring', 'pendant']
        : undefined;
  put(
    entry.affix,
    entry.value,
    entry.confirmedMinimum ?? old?.minimum ?? null,
    entry.unit,
    entry.status,
    'V4 使用者確認規則或截圖。',
    entry.kind === 'ATTUNEMENT' ? 'ATTUNEMENT' : 'NORMAL',
    allowed,
  );
}
for (const entry of v4.additionalRanges) {
  if (catalog.ordinary.some((row) => row.name === entry.affix)) continue;
  const old = caps.get(entry.affix);
  put(
    entry.affix,
    entry.max,
    entry.min,
    entry.unit,
    entry.status,
    entry.status === 'ESTIMATED'
      ? 'image(20261208-152636).webp 觀察 10.6%，上限及下限為 V4 預估。'
      : 'V4 截圖範圍。',
    old?.scope ??
      (entry.affix.endsWith('穿透') || entry.affix === '外功抗性'
        ? 'ATTUNEMENT'
        : 'NORMAL'),
    old?.allowedSlots,
  );
}
put(
  '槍武學增傷',
  7.4,
  null,
  '%',
  'CONFIRMED',
  'image(20261208-144123).webp。',
  'NORMAL',
  ['spear'],
);

const arts = new Map();
const skills = [];
const affixes = [];
const affixCaps = [];
const martialArt = (name) => {
  if (!arts.has(name))
    arts.set(name, {
      ...base,
      id: intern('art', name),
      name,
      translationVerified: false,
      skillIds: [],
    });
  return arts.get(name);
};
const sword = martialArt('無名劍法');
const spear = martialArt('無名槍法');
const scopeByName = new Map();
for (const entry of catalog.ordinary) {
  const art = martialArt(entry.martialArt);
  const eventId = intern('event', entry.category);
  const skillId = intern('event-placeholder', entry.name);
  art.skillIds.push(skillId);
  skills.push({
    ...base,
    id: skillId,
    name: entry.name,
    martialArtId: art.id,
    formulaId: null,
    castTimeMs: null,
    cooldownMs: null,
    hits: [],
    equipmentEventIds: [eventId],
  });
  scopeByName.set(entry.name, {
    martialArtId: art.id,
    eventId,
    kind: entry.category.includes('增療')
      ? 'HEALING'
      : entry.category.includes('護盾')
        ? 'SHIELD'
        : 'DAMAGE',
  });
  put(
    entry.name,
    entry.value.max,
    entry.value.min,
    entry.value.unit,
    entry.value.status,
    entry.evidence + '。防具適用性為開發候選。',
    'ATTUNEMENT',
    [...armors],
  );
}
scopeByName.set('全奇術增傷', { eventId: 'mystic-art', kind: 'DAMAGE' });
const equipmentSets = [];
for (const [group, sets] of [
  ['MAIN_HAND_ACCESSORY', source.weaponSets.sets],
  ['ARMOR', source.defenseSets.sets],
  ['ARCHERY', source.bow.sets],
]) {
  for (const set of sets) {
    const two = set.twoPiece ?? set;
    const status = two.valueStatus ?? two.status;
    const local = {
      玉斗: 'yudou',
      撼天: 'hantian',
      易相: 'yixiang',
      飲羽: 'yinyu',
      驚弦: 'jingxian',
      追影: 'zhuiying',
    };
    equipmentSets.push({
      ...base,
      id: local[set.name] ?? intern('set', set.name),
      name: set.name,
      group,
      verified: status === 'CONFIRMED',
      sourceIds: [sourceId],
      bonuses: [
        {
          pieces: 2,
          effectiveLevel: two.effectiveLevel,
          stats: [
            {
              statId: stat(two.stat, two.stat.endsWith('率') ? '%' : 'points'),
              value: recorded(
                two.value,
                'V4 截圖或使用者同類套裝規則，只驗證此靜態開發值。',
              ),
            },
          ],
        },
      ],
      ...(group === 'ARCHERY'
        ? {}
        : {
            pveFourPiece:
              set.name === '急風驟'
                ? {
                    status: 'DEVELOPMENT',
                    eventId: 'airborne-heavy',
                    bonus: estimated(
                      set.fourPiece.effect.airborneHeavyDamageBonusPct,
                      set.fourPiece.effect.airborneHeavyDamageBonusPct,
                      '截圖確認空中重擊 +10%，以開發用獨立倍率執行。擊倒和正式乘區待核。',
                    ),
                  }
                : {
                    status: 'PENDING',
                    scope: group === 'ARMOR' ? 'DEFENSIVE' : 'OUTGOING',
                  },
          }),
    });
  }
}
for (const entry of caps.values()) {
  const { name, unit, maximum, minimum, note, status, scope } = entry;
  const equipmentScope = scopeByName.get(name);
  const statId = stat(name, unit, Boolean(equipmentScope));
  const id = intern('affix', name);
  affixes.push({
    ...base,
    id,
    statId,
    name,
    ...(equipmentScope && { equipmentScope }),
  });
  const bound = (value) =>
    value == null
      ? unknown('尚無同條件已知端點')
      : status === 'ESTIMATED'
        ? estimated(value, 10.6, note)
        : recorded(value, note);
  for (const quality of ['gold', 'purple']) {
    affixCaps.push({
      ...base,
      id: id + '-' + quality,
      tierId: 'tier-100',
      quality,
      affixId: id,
      tuningStage: null,
      maximum: bound(maximum),
      minimum: bound(minimum),
      unit,
      chengYinValue: unknown('此版尚無逐詞綴承音資料庫實值，已確認實裝可手填'),
      step: null,
      roundingRule: null,
      precisionVerified: false,
      ...(scope === 'NORMAL' &&
        status !== 'ESTIMATED' && {
          chengYinModel: {
            formulaId: model,
            modelVersion: '0.94-development',
            registeredAt: date,
            ratio: 0.94,
            sourceIds: [sourceId],
            precision: null,
            precisionVerified: false,
          },
        }),
    });
  }
}
const equipment = [];
for (const item of source.base.items) {
  for (const slotId of item.slot === 'sword' &&
  source.base.weaponScopeStatus === 'CONFIRMED'
    ? Object.keys(weaponTypes)
    : [item.slot]) {
    const quality = item.quality.toLowerCase();
    equipment.push({
      ...base,
      id: 'tier-100-' + slotId + '-' + quality,
      name: '100 階 ' + slotId + ' ' + quality,
      slotId,
      tierId: 'tier-100',
      quality,
      requiredLevel: 100,
      affixPositions: {
        fixed: (
          v4.fixedPools[slotId] ??
          (Object.hasOwn(weaponTypes, slotId) ? v4.fixedPools.weapon : [])
        )
          .filter((name) => caps.has(name))
          .map((name) => intern('affix', name)),
        random: [...caps.values()]
          .filter(
            (entry) =>
              entry.scope === 'NORMAL' &&
              (!entry.allowedSlots || entry.allowedSlots.includes(slotId)) &&
              (!v4.slotRestrictionsReview[entry.name] ||
                v4.slotRestrictionsReview[entry.name].includes(slotId)),
          )
          .map((entry) => intern('affix', entry.name)),
        attunement: [...caps.values()]
          .filter(
            (entry) =>
              entry.scope === 'ATTUNEMENT' &&
              (entry.allowedSlots
                ? entry.allowedSlots.includes(slotId)
                : !armors.has(slotId)),
          )
          .map((entry) => intern('affix', entry.name)),
      },
      baseStats: Object.entries(item.stats).map(([key, value]) => ({
        statId: stat(baseLabels[key], 'points'),
        value: recorded(value.value, value.source ?? item.evidence),
      })),
      allowedAffixIds: affixes
        .filter(({ name }) => {
          const { allowedSlots, scope } = caps.get(name);
          return allowedSlots
            ? allowedSlots.includes(slotId)
            : scope !== 'ATTUNEMENT' || !armors.has(slotId);
        })
        .map(({ id }) => id),
    });
  }
}
const release = {
  schemaVersion: '1.0.0',
  purpose: 'SYNTHETIC_TEST',
  equipmentDevelopment: {
    status: 'DRAFT_REVIEW',
    targetBuild,
    verifiedBuild: null,
    pve: 'DEVELOPMENT_ONLY',
    pvp: 'DATA_ONLY',
    idAuthority: 'PROJECT_LOCAL',
  },
  version: {
    id: gameVersionId,
    region: 'GLOBAL',
    label: targetBuild + ' · 100 階裝備開發版（Build 待核）',
    availableLevels: [100],
    levelCap: 100,
  },
  sources: [
    {
      ...base,
      id: sourceId,
      region: 'GLOBAL',
      title: 'ISSUE-021 使用者提供 V4 證據與規則',
      url: 'https://github.com/devil821203/wwm/blob/dev/management/issues/ISSUE-021-LEVEL-100-EQUIPMENT-RULES.md',
      retrievedAt: date,
      rawHash: source.source.sha256['README.md'],
      licenseStatus: 'MANUAL_ONLY',
      confidence: 'UNKNOWN',
    },
  ],
  paths: [
    {
      ...base,
      id: 'bellstrike_splendor',
      zhTW: '鳴金·虹',
      en: 'Bellstrike Splendor',
      martialArts: [sword.name, spear.name],
      role: 'DPS',
      mechanicsHint: [],
      translationVerified: false,
      formulaStatus: 'UNKNOWN',
      martialArtIds: [sword.id, spear.id],
      formulaIds: [],
    },
  ],
  martialArts: [...arts.values()],
  stats: [...names.values()],
  skills,
  formulas: [
    {
      ...base,
      id: model,
      implementationId: 'equipment-review-model',
      formulaVersion: 'development-v1',
      parameters: {},
    },
  ],
  equipment,
  affixes,
  affixCaps,
  equipmentSets,
};
const archive = {
  format: 'WWM_PLAYER_ARCHIVE',
  schemaVersion: '1.0.0',
  exportedAt: date,
  characters: [],
  builds: [],
  equipment: [],
  overrides: [],
  dataReleases: [release],
};
const filename = directory + '100-equipment-panel-development-v2.json';
const output = JSON.stringify(archive, null, 2) + '\n';
if (process.argv.includes('--check')) {
  if (readFileSync(filename, 'utf8').replace(/\r\n/g, '\n') !== output)
    throw new Error('100 階開發資料包與來源不一致');
} else writeFileSync(filename, output);
