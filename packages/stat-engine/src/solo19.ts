import { solo19Observations as evidence } from '@wwm/game-data';

export const solo19Model = {
  id: 'international-solo19-2026-12-10-v1',
  source: 'user-solo19-transcription',
  accuracyBase: 0.65,
  critCap: 0.8,
  affinityCap: 0.4,
  status: 'ESTIMATED',
} as const;

/** Inputs are ratios, including direct rates. Return null in unvalidated overflow cases. */
export function resolveSolo19Judgment(input: {
  accuracy: number;
  crit: number;
  affinity: number;
  directCrit: number;
  directAffinity: number;
  grazeConversion: number;
}) {
  const resistance = evidence.judgmentResistanceByStage[19] / 100;
  if (
    Object.values(input).some((n) => !Number.isFinite(n) || n < 0) ||
    input.accuracy < solo19Model.accuracyBase ||
    input.directCrit > 1 ||
    input.directAffinity > 1 ||
    input.grazeConversion > 1
  )
    return null;
  const accuracy =
    solo19Model.accuracyBase +
    (input.accuracy - solo19Model.accuracyBase) / (1 + resistance);
  const crit =
    Math.min(input.crit / (1 + resistance), solo19Model.critCap) +
    input.directCrit;
  const affinity =
    Math.min(input.affinity / (1 + resistance), solo19Model.affinityCap) +
    input.directAffinity;
  if (accuracy > 1 || crit > 1 || affinity > 1) return null;
  const critical = accuracy * crit;
  const graze = (1 - accuracy) * (1 - affinity) * (1 - input.grazeConversion);
  const normal = 1 - (critical + affinity + graze);
  if (normal < 0) return null;
  return { critical, affinity, graze, normal, model: solo19Model };
}

export type Solo19Armory = 'general' | 'metal' | 'stone' | 'silk';
type Attack = { min: number; max: number };

export function solo19ArmoryBonus(mode: Solo19Armory) {
  const attacks = {
    metal: evidence.armory.metal.metal,
    stone: evidence.armory.stone.stone,
    silk: evidence.armory.silk.silk,
  };
  const [min, max] =
    mode === 'general' ? evidence.armory.general.physical : attacks[mode];
  return {
    stat: mode === 'general' ? 'physical' : mode,
    attack: { min, max },
    hp: evidence.armory.hp,
    status: 'OBSERVED_DISPLAY',
  } as const;
}

const talents = evidence.talents;
const innerWays = evidence.innerWays;
type Talent = keyof typeof talents;
type InnerWay =
  | '無名心法'
  | '千山法'
  | '凝神章'
  | '威猛歌'
  | '明非通判'
  | '神斷青鋒'
  | '浮梁一夜';
type Selection<T> = { name: T; rank: number | null };
type StatDeltas = {
  physicalMin: number;
  physicalMax: number;
  metalMin: number;
  metalMax: number;
  stoneMin: number;
  stoneMax: number;
  silkMin: number;
  silkMax: number;
  hp: number;
  crit: number;
  affinity: number;
  directAffinity: number;
  physicalPen: number;
  metalPen: number;
};
export type Solo19Components =
  | {
      // Caller supplies only independent sources. An observed total must never be used here.
      kind: 'independent-components';
      metalMax: number | null;
      stoneMin: number | null;
      momentum: number | null;
      strength: number | null;
      agility: number | null;
    }
  | { kind: 'observed-panel' };

/** Produces deltas only. Recompute from selections when a loadout changes. */
export function resolveSolo19Permanent(input: {
  base: Solo19Components;
  armory?: Solo19Armory;
  talents: Selection<Talent>[];
  innerWays: Selection<InnerWay>[];
}) {
  if (
    input.base.kind !== 'independent-components' ||
    input.talents.length > 2 ||
    new Set(input.talents.map(({ name }) => name)).size !==
      input.talents.length ||
    new Set(input.innerWays.map(({ name }) => name)).size !==
      input.innerWays.length
  )
    return null;
  const { base } = input;
  const observed: Partial<StatDeltas> = {};
  const conditional: InnerWay[] = [];
  const unresolved: string[] = [];
  let missingInnerWay = false;
  const supportedTalents = input.talents.filter(({ name, rank }) => {
    if (talents[name].rank === rank) return true;
    unresolved.push(name + ':重數');
    return false;
  });
  function add(key: keyof StatDeltas, value: number) {
    observed[key] = (observed[key] ?? 0) + value;
  }
  function addAttack(
    type: 'physical' | 'metal' | 'stone' | 'silk',
    { min, max }: Attack,
  ) {
    add(`${type}Min`, min);
    add(`${type}Max`, max);
  }
  if (input.armory) {
    const armory = solo19ArmoryBonus(input.armory);
    addAttack(armory.stat, armory.attack);
    add('hp', armory.hp);
  }
  for (const { name } of supportedTalents) {
    const [min, max] =
      name === '無名劍法'
        ? talents[name].metalAttack
        : talents[name].stoneAttack;
    addAttack(name === '無名劍法' ? 'metal' : 'stone', { min, max });
  }
  for (const { name, rank } of input.innerWays) {
    if (rank === null || rank !== innerWays[name].rank) {
      unresolved.push(name + ':重數');
      missingInnerWay = true;
      continue;
    }
    switch (name) {
      case '無名心法':
      case '神斷青鋒':
        add('physicalMax', innerWays[name].physicalMax);
        add('directAffinity', innerWays[name].directAffinity);
        break;
      case '千山法': {
        const [min, max] = innerWays[name].metalAttack;
        addAttack('metal', { min, max });
        add('metalPen', innerWays[name].metalPen);
        break;
      }
      case '凝神章':
      case '明非通判': {
        const [min, max] = innerWays[name].physicalAttack;
        addAttack('physical', { min, max });
        if (name === '凝神章') add('physicalPen', innerWays[name].physicalPen);
        break;
      }
      case '威猛歌':
        add('affinity', innerWays[name].affinity);
        break;
    }
    if (name !== '無名心法') conditional.push(name);
  }
  const estimates: { talent: Talent; stat: string; value: number | null }[] =
    [];
  const missingTalent = supportedTalents.length !== input.talents.length;
  for (const { name } of supportedTalents) {
    const metal = name === '無名劍法';
    const attack = metal ? base.metalMax : base.stoneMin;
    const bonus = metal ? observed.metalMax : observed.stoneMin;
    const threshold = metal
      ? talents[name].metalMaxThreshold
      : talents[name].stoneMinThreshold;
    estimates.push({
      talent: name,
      stat: metal ? 'metalPen' : 'stonePen',
      value:
        attack === null || missingTalent || missingInnerWay
          ? null
          : Math.min(attack + (bonus ?? 0), threshold) *
            (metal ? 0.0336 : 0.0672),
    });
    if (name === '無名劍法') {
      estimates.push({
        talent: name,
        stat: 'physicalMax',
        value:
          base.momentum === null
            ? null
            : Math.min(base.momentum, talents[name].momentumThreshold) * 0.264,
      });
    }
    if (name === '十方破陣') {
      if (
        base.agility !== null &&
        base.agility >= talents[name].agilityThreshold
      )
        add('crit', talents[name].critBonus);
      else unresolved.push(name + ':敏未達門檻或未知時的會心曲線');
    }
    if (name === '嗟夫刀法') {
      if (
        base.strength !== null &&
        base.strength >= talents[name].strengthThreshold
      )
        add('physicalMax', talents[name].physicalMaxBonus);
      else unresolved.push(name + ':勁未達門檻或未知時的外攻曲線');
      unresolved.push(name + ':體分支');
    }
  }
  return { observed, estimates, conditional, unresolved, model: solo19Model };
}
