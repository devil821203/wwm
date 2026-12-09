import { calculateCharacterPanel, type EngineRequest } from '@wwm/stat-engine';
import { Solo19Evidence } from './Solo19Evidence';
import { resolveArenaEffects, valueStatusLabel } from '@wwm/game-data';
import {
  reviewArena,
  reviewStatus,
  type ReviewStatus,
} from '../equipment/tier100-review';

const format = (value: number | null | undefined, unit: string | undefined) =>
  value == null
    ? '未知'
    : new Intl.NumberFormat('zh-TW', { maximumFractionDigits: 8 }).format(
        value,
      ) + (unit === 'points' ? '' : (unit ?? ''));

export function CharacterPanel({
  request,
  savedBuild,
}: {
  request: EngineRequest;
  savedBuild: EngineRequest['build'];
}) {
  const panel = calculateCharacterPanel(request);
  const saved = calculateCharacterPanel({ ...request, build: savedBuild });
  const savedById = new Map(
    saved.rows.map((row) => [row.id, row.result?.value]),
  );
  const selected = request.equipment.filter((item) =>
    request.build.equipmentIds.includes(item.id),
  );
  const arena = resolveArenaEffects(
    selected.flatMap((item) => {
      const effect = reviewArena(item.slotId).find(
        (entry) => entry.id === item.arenaEffectId,
      );
      return effect && item.quality
        ? [{ effectId: effect.id, quality: item.quality, effect }]
        : [];
    }),
    'PVP',
  );
  const recorded = new Map(
    request.build.recordedPanel?.map((row) => [row.label, row]),
  );
  return (
    <section className="panel" aria-label="人物數值面板">
      <h2>人物數值面板</h2>
      <p>比較基準為目前已儲存配置。點選屬性可查看原值、來源與缺值。</p>
      {panel.issues.length > 0 && (
        <p className="field-note">{panel.issues.join('、')}</p>
      )}
      <div style={{ overflowX: 'auto' }}>
        <table>
          <thead>
            <tr>
              <th scope="col">屬性</th>
              <th scope="col">目前數值</th>
              <th scope="col">與已儲存配置差值</th>
            </tr>
          </thead>
          <tbody>
            {panel.rows.map(({ group, name, id, result }) => {
              const previous = savedById.get(id);
              const observed = recorded.get(name);
              const delta =
                result?.value == null || previous == null
                  ? null
                  : result.value - previous;
              return (
                <tr key={id}>
                  <th scope="row">
                    <details>
                      <summary>{name}</summary>
                      <p>{group}</p>
                      {result?.contributions.length ? (
                        <ul>
                          {result.contributions.map((entry) => (
                            <li key={entry.id}>
                              {entry.label}
                              {format(entry.value.value, result.unit)}（
                              {valueStatusLabel(entry.value)}）
                              {'sourceIds' in entry.value &&
                                ' · ' + entry.value.sourceIds.join('、')}
                              {entry.value.note && ' · ' + entry.value.note}
                              {entry.value.status === 'UNKNOWN' &&
                                ' · ' + entry.value.reason}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p>缺少可適用的版本資料或面板換算。</p>
                      )}
                      {observed && (
                        <p>實拍紀錄 {format(observed.value, observed.unit)}</p>
                      )}
                      {result?.provenance.estimatedDependencies.length ? (
                        <p>
                          預估來源{' '}
                          {result.provenance.estimatedDependencies.join('、')}
                        </p>
                      ) : null}
                    </details>
                  </th>
                  <td>
                    {format(result?.value, result?.unit)}
                    {result?.status === 'ESTIMATED' && '（包含預估資料）'}
                    {result?.value == null &&
                      observed &&
                      ' · 實拍 ' + format(observed.value, observed.unit)}
                  </td>
                  <td>
                    {delta !== null && delta > 0 ? '+' : ''}
                    {format(delta, result?.unit)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <h3>生效套裝</h3>
      {panel.activeSets.length ? (
        <ul>
          {panel.activeSets.map((set) => (
            <li key={set.id + ':' + set.threshold}>
              {set.name} {set.threshold} 件效果（配戴 {set.count} 件）
              {set.effectiveLevel === null && ' · 生效等級待核'}
            </li>
          ))}
        </ul>
      ) : (
        <p>目前無可確認的生效套裝。</p>
      )}
      <h3>條件式及 PvP 專屬效果</h3>
      {panel.activeSets
        .filter((set) => set.count >= 4)
        .map((set) => (
          <p key={set.id + ':' + set.threshold}>
            {set.name}四件套（條件式，常駐面板未套用）
          </p>
        ))}
      {arena.active.map(({ effect, quality }) => (
        <p key={effect.id}>
          {effect.name}（僅 PvP，{reviewStatus[effect.status as ReviewStatus]}）
          · {effect.trigger} ·{' '}
          {quality === 'gold'
            ? effect.quality.gold
            : quality === 'purple'
              ? effect.quality.purple
              : '品質效果未知'}
        </p>
      ))}
      <Solo19Evidence />
      {arena.unresolved.map((effect) => (
        <p key={effect}>{effect} · 混合品質優先未知</p>
      ))}
    </section>
  );
}
