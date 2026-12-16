import type {
  AffixCapRule,
  EquipmentInstance,
  ResolvedValue,
} from '@wwm/game-data';

export type GenerationStrategy =
  | { mode: 'max' }
  | { mode: 'inherit' }
  | { mode: 'ratio'; ratio: number }
  | { mode: 'random'; seed: number };

function sample(seed: number, key: string) {
  let state = seed >>> 0;
  for (const character of key) {
    state = Math.imul(state ^ character.charCodeAt(0), 0x9e3779b1);
    state ^= state >>> 16;
  }
  return (state >>> 0) / 4294967296;
}

export function generatedAffix(
  cap: AffixCapRule,
  strategy: GenerationStrategy,
  allowEstimated: boolean,
  unknown: ResolvedValue,
  evaluatedAt: string,
  key: string,
): EquipmentInstance['affixes'][number] | undefined {
  let current: ResolvedValue = unknown;
  let valueMode: EquipmentInstance['affixes'][number]['valueMode'] = 'MAX';
  const { maximum, minimum, step } = cap;
  const usableMaximum =
    maximum.status === 'RECORDED' ||
    (allowEstimated && maximum.status === 'ESTIMATED');
  if (strategy.mode === 'max') {
    if (!usableMaximum) return;
  } else if (strategy.mode === 'inherit') {
    const modeled =
      allowEstimated &&
      (cap.chengYinValue.status === 'ESTIMATED' ||
        (cap.chengYinModel && usableMaximum));
    if (cap.chengYinValue.status !== 'RECORDED' && !modeled) return;
    valueMode = 'CHENG_YIN';
  } else {
    if (
      maximum.status !== 'RECORDED' ||
      minimum?.status !== 'RECORDED' ||
      !cap.precisionVerified ||
      !step ||
      !cap.roundingRule
    )
      return;
    const steps = (maximum.value - minimum.value) / step;
    const count = Math.round(steps);
    if (count < 0 || count >= 4294967296 || Math.abs(steps - count) > 1e-8)
      return;
    let value: number;
    if (strategy.mode === 'ratio') {
      if (!(strategy.ratio > 0 && strategy.ratio <= 1)) return;
      value = maximum.value * strategy.ratio;
      const index = (value - minimum.value) / step;
      if (
        index < -1e-8 ||
        index > count + 1e-8 ||
        Math.abs(index - Math.round(index)) > 1e-8
      )
        return;
    } else {
      if (
        !Number.isInteger(strategy.seed) ||
        strategy.seed < 0 ||
        strategy.seed > 4294967295
      )
        return;
      const index = Math.floor(sample(strategy.seed, key) * (count + 1));
      value = index === count ? maximum.value : minimum.value + index * step;
    }
    valueMode = 'MANUAL';
    current = {
      status: 'MANUAL_CONFIRMED',
      value,
      gameVersionId: cap.gameVersionId,
      confirmation: {
        origin: 'MANUAL',
        confirmedAt: evaluatedAt,
        evidenceIds: [...new Set([...minimum.sourceIds, ...maximum.sourceIds])],
      },
      note:
        strategy.mode === 'ratio'
          ? '依明確合法區間設定比例的試算值'
          : '由已驗證區間與種子取樣的試算值',
    };
  }
  return {
    affixId: cap.affixId,
    valueMode,
    current,
    maximum: unknown,
    effective: unknown,
  };
}
