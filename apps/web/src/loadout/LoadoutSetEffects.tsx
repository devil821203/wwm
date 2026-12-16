import type { GameDataRelease } from '@wwm/game-data';
import type { LoadoutSnapshot } from './loadout-history';
import { activeLoadoutSets, equippedSetAssignments } from './loadout-sets';
import preset from './generation-preset.json';

const format = new Intl.NumberFormat('zh-TW', { maximumFractionDigits: 4 });
const percent = new Intl.NumberFormat('zh-TW', {
  style: 'percent',
  maximumFractionDigits: 4,
});

export function LoadoutSetEffects({
  snapshot,
  release,
}: {
  snapshot: LoadoutSnapshot;
  release: GameDataRelease;
}) {
  const effects = activeLoadoutSets(
    equippedSetAssignments(snapshot, release),
    release,
    snapshot.training?.level ?? preset.characterLevel,
  );
  if (!effects.length) return null;
  return (
    <section className="set-line" aria-label="套裝統計">
      <h3>套裝統計</h3>
      {effects.map(({ set, pieces, bonuses, fourPiece }) => (
        <details key={set.id}>
          <summary>
            {set.name} × {pieces}
            {bonuses.length > 0 || fourPiece ? ' · 已生效' : ''}
          </summary>
          {bonuses.map(({ pieces: threshold, stats }) => (
            <p key={threshold}>
              {threshold} 件套 ·{' '}
              {stats
                .map(({ statId, value }) => {
                  const stat = release.stats.find((row) => row.id === statId);
                  const formatter = stat?.unit === 'ratio' ? percent : format;
                  const amount =
                    value.value === null
                      ? '未知'
                      : formatter.format(value.value) +
                        (stat?.unit === '%' ? '%' : '');
                  return (
                    (stat?.name ?? statId) +
                    ' ' +
                    amount +
                    (value.status === 'ESTIMATED' ? '（預估值）' : '')
                  );
                })
                .join('、') || '效果數值未知'}
            </p>
          ))}
          {fourPiece && (
            <p>
              4 件套 · {fourPiece.description}{' '}
              {[
                fourPiece.trigger && '觸發 ' + fourPiece.trigger,
                fourPiece.targetCondition &&
                  '目標 ' + fourPiece.targetCondition,
                fourPiece.durationSeconds &&
                  '持續 ' + fourPiece.durationSeconds + ' 秒',
                fourPiece.cooldownSeconds &&
                  '間隔 ' + fourPiece.cooldownSeconds + ' 秒',
                fourPiece.maxStacks && '最多 ' + fourPiece.maxStacks + ' 層',
                set.pveFourPiece?.status === 'PENDING' &&
                  '條件效果未納入參考 DPS',
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          )}
          {pieces >= 4 &&
            !fourPiece &&
            set.pveFourPiece?.status === 'DEVELOPMENT' && (
              <p>4 件套 · 觸發事件 {set.pveFourPiece.eventId}</p>
            )}
        </details>
      ))}
    </section>
  );
}
