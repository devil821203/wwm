import { archerySlot, equipmentSetGroup } from '@wwm/game-data';
import data from '../../../../data/staging/equipment-affixes/100-v4-review.json';
import attunements from '../../../../data/staging/equipment-affixes/100-attunements-v4.json';

export const reviewStatus = {
  CONFIRMED: '已確認（審核資料）',
  REVIEW_PENDING: '待審核',
  ESTIMATED: '預估值',
  UNKNOWN: '未知',
} as const;

export type ReviewStatus = keyof typeof reviewStatus;
export const baseLabels: Record<string, string> = {
  minPhysicalAttack: '最小外功攻擊',
  maxPhysicalAttack: '最大外功攻擊',
  maxHp: '氣血最大值',
  physicalDefense: '外功防禦',
};

const setId = (name: string, fallback: string) =>
  ({
    玉斗: 'yudou',
    撼天: 'hantian',
    易相: 'yixiang',
    飲羽: 'yinyu',
    驚弦: 'jingxian',
    追影: 'zhuiying',
  })[name] ?? fallback;

export function reviewSets(slot: string | undefined) {
  const group = equipmentSetGroup(slot);
  if (group === 'ARCHERY')
    return data.bow.sets.map((set, index) => ({
      ...set,
      id: setId(set.name, 'review-bow-' + index),
    }));
  if (group === 'ARMOR')
    return data.defenseSets.sets.map((set, index) => ({
      name: set.name,
      id: setId(set.name, 'review-armor-' + index),
      pieces: 2,
      ...set.twoPiece,
    }));
  return data.weaponSets.sets.map((set, index) => ({
    name: set.name,
    id: setId(set.name, 'review-main-' + index),
    pieces: 2,
    stat: set.twoPiece.stat,
    value: set.twoPiece.value,
    status: set.twoPiece.valueStatus,
    effectiveLevel: set.twoPiece.effectiveLevel,
  }));
}

export function reviewBase(slot: string | undefined, quality: string | null) {
  const sourceSlot = slot === 'spear' || slot === 'weapon' ? 'sword' : slot;
  return data.base.items.find(
    (row) => row.slot === sourceSlot && row.quality.toLowerCase() === quality,
  );
}

export function reviewArena(slot: string | undefined) {
  const pool = slot === 'sword' || slot === 'spear' ? 'weapon' : slot;
  return attunements.arena.filter((entry) => entry.slot === pool);
}

export function reviewChoices(slot: string | undefined, index: number) {
  if (archerySlot(slot)) return [];
  const pool = slot === 'sword' || slot === 'spear' ? 'weapon' : slot;
  if (index === 0 && pool && pool !== 'status')
    return (
      data.review.fixedPools[
        pool as keyof Omit<typeof data.review.fixedPools, 'status'>
      ] ?? []
    );
  if (index === 5) {
    const attunementSlot = slot === 'weapon' ? 'sword' : slot;
    const ordinary =
      attunementSlot && !['status', 'complete'].includes(attunementSlot)
        ? (data.review.attunementPools[
            attunementSlot as keyof Omit<
              typeof data.review.attunementPools,
              'status' | 'complete'
            >
          ] ?? [])
        : [];
    return ['head', 'chest', 'legs', 'wrist'].includes(pool ?? '')
      ? [
          ...new Set([
            ...ordinary,
            ...attunements.ordinary.map((entry) => entry.name),
          ]),
        ]
      : ordinary;
  }
  return [
    ...new Set([
      ...data.review.transferSeriesRules.flatMap((rule) => rule.affixes),
      ...data.legacyMaxima.flatMap((rule) => rule.affixes),
      ...data.review.candidateMaxima
        .filter((rule) => rule.kind === 'TUNING')
        .map((rule) => rule.affix),
      '槍武學增傷',
      '全奇術增傷',
    ]),
  ].filter((name) => {
    const allowed =
      data.review.slotRestrictionsReview[
        name as keyof typeof data.review.slotRestrictionsReview
      ];
    return (
      (!allowed || allowed.includes(pool ?? '')) &&
      (name !== '劍武學增傷' || slot === 'sword') &&
      (name !== '槍武學增傷' || slot === 'spear')
    );
  });
}

export function reviewMaximum(
  name: string,
  slot: string | undefined,
  index: number,
) {
  if (!reviewChoices(slot, index).includes(name)) return undefined;
  const range =
    index === 5
      ? attunements.ordinary.find((entry) => entry.name === name)?.value
      : undefined;
  const sourceRange =
    range ??
    (slot === data.review.transferEvidence.slot
      ? data.review.transferEvidence.ranges.find((row) => row.affix === name)
      : undefined) ??
    data.review.additionalRanges.find((row) => row.affix === name) ??
    data.review.transferSeriesRules.find((row) => row.affixes.includes(name));
  if (sourceRange)
    return {
      value: sourceRange.max,
      unit: sourceRange.unit,
      status: sourceRange.status,
    };
  if (name === '槍武學增傷')
    return { value: 7.4, unit: '%', status: 'CONFIRMED' };
  const candidate = data.review.candidateMaxima.find(
    (row) => row.affix === name,
  );
  if (candidate)
    return {
      value: candidate.value,
      unit: candidate.unit,
      status: candidate.status,
    };
  const legacy = data.legacyMaxima.find((row) => row.affixes.includes(name));
  return (
    legacy && { value: legacy.value, unit: legacy.unit, status: legacy.status }
  );
}
