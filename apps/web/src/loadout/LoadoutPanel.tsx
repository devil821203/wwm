import { ReviewPanel } from './ReviewPanel';
import { review100 } from './review-100';
import { lazy, Suspense, useState } from 'react';
import type {
  PlayerArchive,
  ResolvedValue,
  StatDefinition,
} from '@wwm/game-data';
import {
  aggregateStats,
  type AggregatedStat,
  type Contribution,
} from '@wwm/stat-engine';
import type { LoadoutSnapshot } from './loadout-history';
const OfficialProfilePanel = lazy(async () => ({
  default: (await import('../player/official/OfficialProfilePanel'))
    .OfficialProfilePanel,
}));

type PanelData = Pick<PlayerArchive, 'builds' | 'characters' | 'dataReleases'>;

function evidence(value: ResolvedValue) {
  if (value.status === 'UNKNOWN') return value.reason;
  if (value.status === 'MANUAL_CONFIRMED') {
    return value.confirmation.evidenceIds.join('、');
  }
  return value.status === 'ESTIMATED'
    ? [value.formulaId, value.modelVersion, ...value.sourceIds].join('、')
    : value.sourceIds.join('、');
}

const groupLabels = {
  BASE: '基礎屬性',
  ATTRIBUTES: '五維',
  RATINGS: '判定',
  PENETRATION: '穿透',
  DAMAGE: '增減傷',
  UNGROUPED: '其他屬性',
} as const;

type Group = NonNullable<StatDefinition['panelGroup']> | 'UNGROUPED';

function Contributions({
  label,
  entries,
}: {
  label: string;
  entries: Contribution[];
}) {
  return (
    <ul aria-label={label}>
      {entries.map((entry) => (
        <li key={entry.id}>
          {entry.label}：{entry.value.value ?? '未知'}
          {entry.value.status === 'ESTIMATED' && ' · 預估值'}
          {' · '}
          {evidence(entry.value)}
        </li>
      ))}
    </ul>
  );
}

export function LoadoutPanel({
  data,
  snapshot,
  candidate,
  allowEstimated = true,
}: {
  data: PanelData;
  snapshot: LoadoutSnapshot;
  candidate?: LoadoutSnapshot;
  allowEstimated?: boolean;
}) {
  const [buildId, setBuildId] = useState('');
  const [expanded, setExpanded] = useState(true);
  const build = data.builds.find((item) => item.id === buildId);
  const character = data.characters.find(
    (item) => item.id === build?.characterId,
  );
  const release = data.dataReleases.find(
    (item) => item.version.id === character?.gameVersionId,
  );
  const mapped =
    build && !(build.recordedPanel?.length || build.recordedInnerWays?.length);
  const evaluatedAt = new Date().toISOString();

  function calculate(value: LoadoutSnapshot) {
    if (
      !build ||
      !character ||
      !release ||
      !mapped ||
      (value.dataVersion !== null &&
        value.dataVersion !== release.version.id) ||
      build.panelMode !== 'BASE_ONLY'
    )
      return;
    const equipment = Object.values(value.slots).map(
      (entry) => entry.equipment,
    );
    return aggregateStats({
      build: {
        ...build,
        equipmentIds: equipment.map((item) => item.id),
        weaponHands: {
          ...(value.slots.mainWeapon && {
            [value.slots.mainWeapon.equipment.id]: 'MAIN',
          }),
          ...(value.slots.offWeapon && {
            [value.slots.offWeapon.equipment.id]: 'OFF',
          }),
        },
      },
      character,
      equipment,
      release,
      evaluatedAt,
      onlyExplicit: false,
    });
  }

  const current = calculate(snapshot);
  const next = candidate ? calculate(candidate) : undefined;
  const groups = new Map<Group, AggregatedStat[]>();
  const stats = Object.values(current?.stats ?? {});
  const hasDetails =
    stats.length > 0 ||
    [snapshot, candidate].some((value) =>
      Object.values(value?.slots ?? {}).some(
        ({ equipment }) =>
          equipment.gameVersionId === review100.version.id &&
          (equipment.affixes.length > 0 ||
            (equipment.effectiveBaseStats?.length ?? 0) > 0),
      ),
    );
  for (const stat of expanded ? stats : stats.slice(0, 3)) {
    const group =
      release?.stats.find((def) => def.id === stat.statId)?.panelGroup ??
      'UNGROUPED';
    const section = groups.get(group);
    if (section) section.push(stat);
    else groups.set(group, [stat]);
  }

  return (
    <aside className="panel loadout-panel" aria-label="即時人物面板">
      <h2>即時人物面板</h2>
      {hasDetails && (
        <button aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? '收合人物詳情' : '展開人物詳情'}
        </button>
      )}
      {data.builds.length > 0 && (
        <label>
          人物面板基準
          <select
            value={buildId}
            onChange={(event) => setBuildId(event.target.value)}
          >
            <option value="">選擇已儲存配置</option>
            {data.builds.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {expanded && (
        <ReviewPanel
          snapshot={snapshot}
          candidate={candidate}
          allowEstimated={allowEstimated}
        />
      )}
      {build?.officialProfile && (
        <Suspense fallback={<p>讀取官方角色面板…</p>}>
          <OfficialProfilePanel
            build={build}
            equipment={Object.values((candidate ?? snapshot).slots).map(
              ({ equipment }) => equipment,
            )}
          />
        </Suspense>
      )}
      {data.builds.length === 0 && (
        <p>在「角色與配置」保存裸裝面板後，可在此查看屬性變化。</p>
      )}
      {build && !current && !build.officialProfile && (
        <p>屬性未知。請檢查版本、裸裝面板類型與未對照的面板或心法資料。</p>
      )}
      {build &&
        candidate?.dataVersion &&
        release &&
        candidate.dataVersion !== release.version.id && (
          <p>預覽版本與人物面板基準不同，無法計算屬性差值。</p>
        )}
      {[...groups.entries()].map(([group, entries]) => (
        <section key={group} aria-label={groupLabels[group]}>
          {expanded && <h3>{groupLabels[group]}</h3>}
          {entries.map((stat) => {
            const label =
              release?.stats.find((def) => def.id === stat.statId)?.name ??
              stat.statId;
            const after = next?.stats[stat.statId]?.value ?? null;
            return (
              <details key={stat.statId}>
                <summary>
                  {label}：{stat.value ?? '未知'}
                  {stat.value === null ? '' : ' ' + stat.unit}
                  {stat.status === 'ESTIMATED' && ' · 預估值'}
                  {next && (
                    <>
                      {' '}
                      → {after ?? '未知'}
                      {after !== null &&
                        stat.value !== null &&
                        '（差值 ' +
                          new Intl.NumberFormat('zh-TW', {
                            maximumFractionDigits: 8,
                            signDisplay: 'exceptZero',
                          }).format(after - stat.value) +
                          '）'}
                      {next.stats[stat.statId]?.status === 'ESTIMATED' &&
                        ' · 預估值'}
                    </>
                  )}
                </summary>
                <Contributions
                  label="目前數值來源"
                  entries={stat.contributions}
                />
                {next?.stats[stat.statId] && (
                  <Contributions
                    label="預覽數值來源"
                    entries={next.stats[stat.statId].contributions}
                  />
                )}
              </details>
            );
          })}
        </section>
      ))}
      {[
        ...new Set([
          ...(current?.issues ?? []),
          ...(current?.warnings ?? []),
          ...(next?.issues ?? []),
          ...(next?.warnings ?? []),
        ]),
      ].map((issue) => (
        <p key={issue}>{issue}</p>
      ))}
    </aside>
  );
}
