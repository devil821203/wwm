import { review100 } from './review-100';
import type { LoadoutSnapshot } from './loadout-history';
import {
  estimateObservedLoadout,
  observedEquipmentTotals,
} from './observed-loadout-panel';

const amount = new Intl.NumberFormat('zh-TW', { maximumFractionDigits: 2 });

export function ReviewPanel({
  snapshot,
  candidate,
  allowEstimated,
}: {
  snapshot: LoadoutSnapshot;
  candidate?: LoadoutSnapshot;
  allowEstimated: boolean;
}) {
  const current = observedEquipmentTotals(snapshot),
    next = observedEquipmentTotals(candidate);
  if (!current.size && !next.size) return null;
  const modeled = allowEstimated
    ? estimateObservedLoadout(candidate ?? snapshot, candidate ? next : current)
    : undefined;
  return (
    <section aria-label="候選裝備小計">
      {modeled && (
        <section aria-label="鳴金·虹參考面板">
          <h3>鳴金·虹參考面板</h3>
          <p>
            55 秒參考 DPS：
            {modeled.dps === null
              ? '無法計算'
              : `${amount.format(modeled.dps)} · 預估值（包含預估資料）`}
          </p>
          <details>
            <summary>參考人物數值</summary>
            <dl>
              {Object.entries(modeled.panel).map(([name, value]) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>
                    {amount.format(value)}
                    {name.includes('率') ? '%' : ''} · 預估值
                  </dd>
                </div>
              ))}
            </dl>
          </details>
        </section>
      )}
      <h3>裝備與套裝小計</h3>
      {review100.stats.map((stat) => {
        const a = current.get(stat.id),
          b = next.get(stat.id);
        if (!a && !b) return null;
        const display = (row: typeof a) =>
          !row
            ? '—'
            : row.value === null
              ? '未知'
              : (stat.unit === 'ratio'
                  ? new Intl.NumberFormat('zh-TW', {
                      style: 'percent',
                      maximumFractionDigits: 4,
                    }).format(row.value)
                  : row.value) +
                (row.status === 'ESTIMATED' ? ' · 預估值' : '');
        return (
          <details key={stat.id}>
            <summary>
              {stat.name}：{display(a)}
              {candidate && (
                <>
                  {' '}
                  → {display(b)}
                  {a?.value != null &&
                    b?.value != null &&
                    a.value !== b.value &&
                    '（差值 ' +
                      new Intl.NumberFormat('zh-TW', {
                        maximumFractionDigits: 8,
                        signDisplay: 'exceptZero',
                        style: stat.unit === 'ratio' ? 'percent' : 'decimal',
                      }).format(b.value - a.value) +
                      '）'}
                </>
              )}
            </summary>
            {[a, b].map(
              (r, i) =>
                r && (
                  <ul key={i} aria-label={i ? '預覽來源' : '目前來源'}>
                    {r.list.map(({ label, id, value }) => (
                      <li key={id}>
                        {label}：
                        {value.value === null
                          ? '未知'
                          : stat.unit === 'ratio'
                            ? `${amount.format(value.value * 100)}%`
                            : amount.format(value.value)}
                        {value.status === 'ESTIMATED' ? ' · 預估值' : ''}
                      </li>
                    ))}
                  </ul>
                ),
            )}
          </details>
        );
      })}
    </section>
  );
}
