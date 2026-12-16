import { sumContributions, type Contribution } from '@wwm/stat-engine';
import { review100 } from './review-100';
import type { LoadoutSnapshot } from './loadout-history';
function totals(snapshot?: LoadoutSnapshot) {
  const map = new Map<string, Contribution[]>();
  for (const [slot, entry] of Object.entries(snapshot?.slots ?? {})) {
    const item = entry.equipment;
    if (item.gameVersionId !== review100.version.id) continue;
    const values = [
      ...(item.effectiveBaseStats ?? []),
      ...item.affixes.map((a) => ({ statId: a.affixId, value: a.effective })),
    ];
    values.forEach(({ statId, value }, index) => {
      const list = map.get(statId) ?? [];
      list.push({ id: slot + '-' + index, label: item.name ?? slot, value });
      map.set(statId, list);
    });
  }
  return new Map(
    [...map].map(([key, list]) => [
      key,
      { ...sumContributions(list, review100.version.id, false, []), list },
    ]),
  );
}
export function ReviewPanel({
  snapshot,
  candidate,
}: {
  snapshot: LoadoutSnapshot;
  candidate?: LoadoutSnapshot;
}) {
  const current = totals(snapshot),
    next = totals(candidate);
  if (!current.size && !next.size) return null;
  return (
    <section aria-label="候選裝備小計">
      <h3>裝備小計 · 待審核</h3>
      <p>未加裸裝、套裝、五音及 75 層防具。條件增傷分列，人物總值未知。</p>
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
                  <div key={i}>
                    {i ? '預覽' : '目前'} ·{' '}
                    {r.list.map(({ label, id, value }) => (
                      <p key={id}>
                        {label} {value.value ?? '未知'}{' '}
                        {value.status === 'ESTIMATED' && '預估值'} ·{' '}
                        {value.status === 'UNKNOWN'
                          ? value.reason
                          : (value.note ?? value.status)}
                      </p>
                    ))}
                  </div>
                ),
            )}
          </details>
        );
      })}
    </section>
  );
}
