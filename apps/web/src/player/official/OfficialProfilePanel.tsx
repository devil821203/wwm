import type { Build, EquipmentInstance } from '@wwm/game-data';
import { isRatio, reference, statName, statsById } from './official-reference';
import { officialEquipmentPanel } from './official-panel';

const flat = new Intl.NumberFormat('zh-TW', { maximumFractionDigits: 4 });
const ratio = new Intl.NumberFormat('zh-TW', {
  style: 'percent',
  maximumFractionDigits: 4,
});

function display(id: string, value: number) {
  const key = statsById.get(id);
  return (key && isRatio(key) ? ratio : flat).format(value);
}
function identified(
  row: { officialId: string; name?: string; rank?: number } | null,
) {
  return row
    ? (row.name ?? 'ID ' + row.officialId) +
        (row.rank === undefined ? '（階級未知）' : ' · ' + row.rank + ' 級')
    : '—';
}
export function OfficialProfilePanel({
  build,
  equipment,
}: {
  build: Build;
  equipment: readonly EquipmentInstance[];
}) {
  const profile = build.officialProfile;
  if (!profile) return null;
  const { totals, effects } = officialEquipmentPanel(equipment, profile.level);
  return (
    <section aria-label="官方角色面板">
      <h3>官方角色面板</h3>
      <dl>
        <dt>角色等級</dt>
        <dd>{profile.level ?? '未知'}</dd>
        <dt>武學修為</dt>
        <dd>{profile.cultivation ?? '未知'}</dd>
        <dt>主副武學</dt>
        <dd>{profile.martialArts.map(identified).join('／')}</dd>
        <dt>心法</dt>
        <dd>{profile.innerWays.map(identified).join('／') || '未知'}</dd>
        <dt>奇術</dt>
        <dd>{profile.mysticSkills.map(identified).join('／') || '未知'}</dd>
      </dl>
      <h4>已知裝備屬性小計</h4>
      <dl aria-label="官方裝備屬性小計">
        {totals.map(({ id, name, value, status }) => (
          <div key={id}>
            <dt>{name}</dt>
            <dd>
              {value === null ? '未知' : display(id, value)}
              {status === 'ESTIMATED' ? '（預估值）' : ''}
            </dd>
          </div>
        ))}
      </dl>
      {effects.length > 0 && (
        <p>
          套裝件數
          {effects
            .map(({ set, pieces }) => set.name + ' × ' + pieces)
            .join('、')}
        </p>
      )}
      <p>完整人物面板與 DPS 仍缺角色基礎面板、武庫及版本公式。</p>
    </section>
  );
}

export function OfficialGearList({
  equipment,
}: {
  equipment: readonly EquipmentInstance[];
}) {
  return (
    <ul aria-label="官方裝備明細">
      {equipment.map((item) => (
        <li key={item.id}>
          <details>
            <summary>
              {item.name} · {item.equipmentLevel ?? '階級未知'} ·{' '}
              {item.quality === 'gold'
                ? '金色'
                : item.quality === 'purple'
                  ? '紫色'
                  : '品質未知'}
            </summary>
            {item.officialImport?.catalogId && (
              <p>官方裝備 ID {item.officialImport.catalogId}</p>
            )}
            <ul>
              {item.affixes.map(({ affixId, current, maximum }, index) => (
                <li key={index}>
                  {reference.attunements[statsById.get(affixId) ?? ''] &&
                    '定音 · '}
                  {statName(statsById.get(affixId) ?? affixId)}
                  {current.value === null
                    ? '未知'
                    : display(affixId, current.value)}
                  {maximum.value !== null &&
                    ' · 參考滿值 ' +
                      display(affixId, maximum.value) +
                      '（預估值）'}
                </li>
              ))}
            </ul>
          </details>
        </li>
      ))}
    </ul>
  );
}
