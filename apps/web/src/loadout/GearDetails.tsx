import type {
  EquipmentInstance,
  GameDataRelease,
  ResolvedValue,
} from '@wwm/game-data';

import { review100 } from './review-100';

function detail(v: ResolvedValue, brief = false) {
  if (brief)
    return (
      <>
        {v.value ?? '未知'}
        {v.status === 'ESTIMATED' && ' · 預估值'}
      </>
    );
  const source =
    v.status === 'UNKNOWN'
      ? v.reason
      : v.status === 'MANUAL_CONFIRMED'
        ? '手動 · ' + v.confirmation.evidenceIds.join('、')
        : v.sourceIds.join('、');
  return (
    <>
      {v.value ?? '未知'}{' '}
      {v.status === 'ESTIMATED' &&
        '預估值 · ' +
          v.formulaId +
          ' ' +
          v.modelVersion +
          ' ' +
          JSON.stringify(v.inputs)}{' '}
      · {source} {v.note}
    </>
  );
}
export function GearDetails({
  item,
  before,
  release,
  baseOnly = false,
}: {
  item: EquipmentInstance;
  before?: EquipmentInstance;
  release?: GameDataRelease;
  baseOnly?: boolean;
}) {
  const version =
    item.gameVersionId === review100.version.id
      ? review100
      : release?.version.id === item.gameVersionId
        ? release
        : undefined;
  const base = item.effectiveBaseStats ?? item.baseStats;
  if (!item.affixes.length && !base.length) return null;
  return (
    <details open={baseOnly} className="gear-detail">
      <summary>
        {baseOnly ? '基礎屬性' : item.affixes.length + ' 詞 · 數值與來源'}
      </summary>
      {base.map((stat) => (
        <div key={stat.statId}>
          {version?.stats.find((s) => s.id === stat.statId)?.name ??
            stat.statId}{' '}
          · {detail(stat.value, !!version?.equipmentEvidence)}
        </div>
      ))}
      {!baseOnly &&
        item.affixes.map((line, i) => {
          const old = before?.affixes[i];
          return (
            <div key={i}>
              {i + 1} ·{' '}
              {old && (
                <>
                  {old.affixId} {old.effective.value ?? '未知'} →{' '}
                </>
              )}
              {version?.affixes.find((a) => a.id === line.affixId)?.name ??
                line.affixId}{' '}
              {detail(line.effective, !!version?.equipmentEvidence)}
            </div>
          );
        })}
    </details>
  );
}
