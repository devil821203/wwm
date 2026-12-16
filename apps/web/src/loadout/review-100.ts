import {
  GameDataReleaseSchema,
  type GameDataRelease,
  type ResolvedValue,
} from '@wwm/game-data';
import pack from '../../../../data/staging/external-comparison-2026-11-27/equipment.json' with { type: 'json' };
import caps from '../../../../data/staging/equipment-affixes/100.json' with { type: 'json' };
import evidence from '../../../../data/staging/equipment-affixes/100-equipment-panel-development-v2.json' with { type: 'json' };
import review from '../../../../data/staging/equipment-affixes/100-v4-review.json' with { type: 'json' };
import { loadoutSlots, type LoadoutSlot } from './loadout-history';

// Retain the version key used by existing drafts and exported plans.
const captured = GameDataReleaseSchema.parse(evidence.dataReleases[0]);
const gameVersionId = 'review-100-20261216';
const date = '2026-12-16T10:53:00+08:00';
const external = 'equipment-20261127',
  shots = 'caps-20261201',
  observed = 'gear-20261119',
  v4 = 'tier100-v4-screenshots';
const sourceIds = [external, shots, observed, v4];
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
  [
    v4,
    '100 階原圖與使用者規則',
    '3bf26fa8abfefdec784ab9040e35df3782c3e6ae50d5a8fda1860e17eeaa4256',
    'data/staging/equipment-affixes/100-v4-review.json',
  ],
].map(([id, title, rawHash, path]) => ({
  id,
  title,
  rawHash,
  gameVersionId,
  region: 'GLOBAL',
  licenseStatus:
    id === v4 || id === shots || id === observed ? 'MANUAL_ONLY' : 'UNKNOWN',
  confidence: id === v4 ? 'CROSSCHECKED' : 'UNKNOWN',
  retrievedAt: date,
  url: 'https://github.com/devil821203/wwm/blob/aba3a78/' + path,
}));
const labels: Record<string, string> = {
  'Max Physical Attack': '最大外功攻擊',
  'Min Physical Attack': '最小外功攻擊',
  'Max HP': '氣血最大值',
  'Physical Defense': '外功防禦',
  'Affinity Rate': '會意率',
  'Critical Rate': '會心率',
  'Critical Damage Multiplier': '會心傷害增幅',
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
const unit = (key: string) =>
  /Rate|Boost|Multiplier/.test(key) ? 'ratio' : 'flat';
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
    note,
  };
}
function projected(value: number, note: string, id = external): ResolvedValue {
  return {
    gameVersionId,
    status: 'ESTIMATED',
    value,
    formulaId: 'same-tier-reference',
    modelVersion: 'review-100-v1',
    estimatedAt: date,
    inputs: { reference: value },
    sourceIds: [id],
    note,
  };
}
const capturedStats = new Map(captured.stats.map((stat) => [stat.id, stat]));
const statKeys = new Map(
  Object.entries(labels).map(([key, name]) => [name, key]),
);
function captureValue(value: ResolvedValue, divisor = 1): ResolvedValue {
  const scale = (amount: number) =>
    divisor === 100 ? Number(`${amount}e-2`) : amount;
  if (value.status === 'RECORDED')
    return recorded(scale(value.value), v4, value.note ?? '同階原圖');
  if (value.status === 'ESTIMATED')
    return projected(scale(value.value), value.note ?? '版本化推估', v4);
  return unknown('原圖未提供可採用的數值');
}
// These IDs only keep previously saved instances resolvable.
const legacySets: Record<LoadoutSlot, string> = {
  mainWeapon: 'yudou',
  offWeapon: 'hantian',
  ring: 'yudou',
  pendant: 'yudou',
  head: 'yixiang',
  chest: 'yixiang',
  wrist: 'yixiang',
  legs: 'yixiang',
  bow: 'yinyu',
  archeryJade: 'yinyu',
};
const rows: [LoadoutSlot, string, number | null, string[]][] = [
  [
    'mainWeapon',
    '劍',
    125,
    [attack, 'Momentum', affinity, 'Max Formless Attack'],
  ],
  [
    'offWeapon',
    '槍',
    126,
    [attack, 'Critical Rate', 'Max Formless Attack', 'Momentum'],
  ],
  ['head', '頭盔', null, [affinity, 'Momentum', attack, bell]],
  ['chest', '衣服', null, ['Momentum', affinity, 'Power', precision]],
  ['wrist', '腕甲', 121, [affinity, bell, boss, 'Power']],
  ['legs', '脛甲', 122, [attack, boss, 'Momentum', affinity]],
  ['ring', '環', 123, ['Power', bell, 'All Martial Arts Boost', attack]],
  ['pendant', '佩', 124, ['All Martial Arts Boost', 'Power', attack, bell]],
  ['bow', '弓箭', null, []],
  ['archeryJade', '射玦', null, []],
];
const weaponEffectDescriptions: Record<string, string> = {
  玉斗: '會意傷害提高 10%，符合真氣條件的目標另有 7.5% 直接會意率。',
  飛隼: '每層外功與鳴金攻擊提高 1.8%。',
  時雨: '會心傷害與治療提高 10%，自身施加的氣血護盾存在期間額外提高 15%。',
  斷獄: '每層氣血傷害提高 1%，滿層時指定衍生與協戰效果額外提高 8%，卸勢立即滿層。',
  煙柳重重:
    '輕重擊分別強化指定的另一類攻擊，外功與牽絲傷害提高 10%，刷新間隔 2 秒。',
  浣花: '額外會心率 5%，會心傷害與治療提高 15%。',
  燕歸: '輕擊及觸發技的氣血傷害提高 12%。目標真氣低於 40% 或具有指定異常時另有對應傷害效果。',
  連星: '每層武學技傷害提高 3%，另有距離加成。受傷減一層，每秒至多取得兩層。',
  撼天: '每層全攻擊提高 1.2%，滿層時指定觸發效果的穿透提高 6，完美閃避立即滿層。',
  急風驟: '浮空重擊傷害提高 10%，擊倒間隔 10 秒。',
  裁雲: '對友軍傷害及治療提高 2%，對自身替換為 6%，最長 15 秒。',
  獄山傾: '目標氣血高於 50% 時提高傷害 5%，目標每多 5% 氣血再提高 1%。',
  傾觴: '每層全攻擊提高 1%，五層時指定酩酊強化技能的氣血傷害另提高 5%。',
  寒芒: '氣血傷害提高 10%，衍生及觸發技的會意傷害另提高 5%。',
};
function observedFourPiece(name: string) {
  const defense = review.defenseSets.sets.find((set) => set.name === name);
  if (defense) return { description: defense.fourPiece.description };
  const effect = review.weaponSets.sets.find((set) => set.name === name)
    ?.fourPiece.effect;
  if (!effect) return;
  const trigger = effect.trigger ?? effect.triggerText ?? effect.condition;
  return {
    description: weaponEffectDescriptions[name],
    ...(trigger && {
      trigger,
    }),
    ...(effect.targetConditionText && {
      targetCondition: effect.targetConditionText,
    }),
    ...(effect.durationSeconds && { durationSeconds: effect.durationSeconds }),
    ...(effect.cooldownSeconds && { cooldownSeconds: effect.cooldownSeconds }),
    ...(effect.maxStacks && { maxStacks: effect.maxStacks }),
    ...((effect.eligibleMartialArts ?? effect.visibleSkills) && {
      martialArts: effect.eligibleMartialArts ?? effect.visibleSkills,
    }),
    ...(effect.eligibleMartialArts && { requiresSameWeapon: true as const }),
  };
}
const shiyuDamage = review.weaponSets.sets.find(({ name }) => name === '時雨')
  ?.fourPiece.effect.criticalDamageAndHealingBonusPct;

type SetDefinition = NonNullable<GameDataRelease['equipmentSets']>[number];
function setBonuses(set: SetDefinition): SetDefinition['bonuses'] {
  const bonuses = set.bonuses.map((bonus) => ({
    ...bonus,
    stats: bonus.stats.flatMap(({ statId, value }) => {
      const stat = capturedStats.get(statId);
      const key = stat && statKeys.get(stat.name);
      return key
        ? [
            {
              statId: idOf(key),
              value: captureValue(value, stat.unit === '%' ? 100 : 1),
            },
          ]
        : [];
    }),
  }));
  if (set.name === '時雨' && shiyuDamage !== undefined) {
    bonuses.push({
      pieces: 4,
      stats: [
        {
          statId: idOf('Critical Damage Multiplier'),
          value: recorded(
            shiyuDamage / 100,
            v4,
            '時雨四件套 · image(20261208-151637).webp',
          ),
        },
      ],
    });
  }
  return bonuses;
}
function buildReview(): GameDataRelease {
  const release: GameDataRelease = {
    schemaVersion: '1.0.0',
    purpose: 'GAME_DATA',
    equipmentEvidence: 'USER_OBSERVATIONS',
    version: {
      id: gameVersionId,
      label: '100 階 · 截圖資料',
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
      {
        id: 'observed-chengyin',
        gameVersionId,
        formulaVersion: 'v4-0.94',
        implementationId: 'equipment-review-model',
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
    equipmentSets: (captured.equipmentSets ?? []).map((set) => ({
      id: set.id,
      name: set.name,
      group: set.group,
      applicableSlots: loadoutSlots.filter((slot) =>
        (set.group === 'ARMOR'
          ? review.defenseSets.allowedSlots
          : set.group === 'MAIN_HAND_ACCESSORY'
            ? review.weaponSets.allowedSlots
            : review.bow.rules.requiredSlots.map((part) =>
                part === 'archery_ring' ? 'archeryJade' : part,
              )
        ).includes(slot),
      ),
      observedFourPiece: observedFourPiece(set.name),
      gameVersionId,
      verified: set.verified,
      sourceIds: [v4],
      ...(set.pveFourPiece?.status === 'PENDING'
        ? { pveFourPiece: set.pveFourPiece }
        : {}),
      bonuses: setBonuses(set),
    })),
  };
  for (const [slot, name, index, preferred] of rows) {
    const armor = review.defenseSets.allowedSlots.includes(slot);
    const item = pack.items.find(
      (i) =>
        i.sourceIndex === index &&
        i.rarity === 'Gold' &&
        i.baseFields['Gear Tier'] === 100,
    );
    const tierId = 'review-100-' + slot.toLowerCase();
    const baseStats: GameDataRelease['equipment'][number]['baseStats'] = [];
    const physicalSlot =
      slot === 'mainWeapon' ? 'sword' : slot === 'offWeapon' ? 'spear' : slot;
    const capturedItem = captured.equipment.find(
      (definition) =>
        definition.slotId === physicalSlot && definition.quality === 'gold',
    );
    for (const { statId, value } of capturedItem?.baseStats ?? []) {
      const stat = capturedStats.get(statId);
      const key = stat && statKeys.get(stat.name);
      if (key)
        baseStats.push({ statId: idOf(key), value: captureValue(value) });
    }
    const positions: string[][] = [];
    const add = (
      key: string,
      maximum: ResolvedValue,
      inherit?: ResolvedValue,
      ordinary = true,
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
      ) {
        const supported = captured.affixes.find(
          (a) =>
            a.name === labels[key] &&
            capturedItem?.allowedAffixIds.includes(a.id),
        );
        const sourceCap =
          (ordinary || key === 'Physical Penetration') && supported
            ? captured.affixCaps.find(
                (c) => c.quality === 'gold' && c.affixId === supported.id,
              )
            : undefined;
        const divisor = sourceCap?.unit === '%' ? 100 : 1;
        release.affixCaps.push({
          id: tierId + '-' + id,
          gameVersionId,
          tierId,
          quality: 'gold',
          affixId: id,
          tuningStage: null,
          maximum:
            sourceCap?.maximum.status === 'RECORDED'
              ? captureValue(sourceCap.maximum, divisor)
              : maximum,
          ...(sourceCap?.minimum?.status === 'RECORDED'
            ? { minimum: captureValue(sourceCap.minimum, divisor) }
            : {}),
          chengYinValue: inherit ?? unknown('無承音紀錄'),
          ...(ordinary && sourceCap?.chengYinModel
            ? {
                chengYinModel: {
                  ...sourceCap.chengYinModel,
                  formulaId: 'observed-chengyin',
                  sourceIds: [v4],
                },
              }
            : {}),
          unit: unit(key),
          step: null,
          roundingRule: null,
        });
      }
      return id;
    };
    if (preferred.length) {
      const fixed = slot === 'legs' ? precision : armor ? affinity : attack;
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
                projected(line.max, note),
                line.relayed == null
                  ? undefined
                  : projected(line.relayed, note + ' · relayed'),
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
      const final = armor ? skill : 'Physical Penetration';
      const found = item?.attunements
        .filter((t) => t.category === 'PvE')
        .flatMap<{ name: string | null; max: number | null }>((t) => t.affixes)
        .find((a) => a.name === final);
      const amount =
        found?.max != null
          ? projected(found.max, 'items[' + index + '].attunements · ' + final)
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
      positions.push([add(final, amount, undefined, false)]);
    }
    if (positions.some((pool) => !pool.length)) continue;
    const base: GameDataRelease['equipment'][number] = {
      id: tierId,
      name,
      slotId: slot.toLowerCase(),
      tierId,
      quality: 'gold',
      gameVersionId,
      requiredLevel: 100,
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
    };
    for (const set of release.equipmentSets ?? []) {
      if (!set.verified || !set.applicableSlots?.includes(slot)) continue;
      release.equipment.push({
        ...base,
        id: set.id === legacySets[slot] ? tierId : `${tierId}-${set.id}`,
        setId: set.id,
        name: set.id === legacySets[slot] ? name : `${name}・${set.name}`,
      });
    }
  }
  return GameDataReleaseSchema.parse(release);
}
export const review100 = buildReview();
export const reviewGaps =
  '同階截圖的已知基礎與套裝已採用。未見完整階段、步進或互斥規則的資料仍可按已知上限配裝；條件四件套的觸發和正式遊戲 Build 另行追蹤。社群詞綴與跨截圖換算以預估標示。';
