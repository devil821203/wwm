import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { aggregateStats } from '@wwm/stat-engine';
import { playerRepository } from '../player/database';
import { SplendorReferencePanel } from './SplendorReferencePanel';
import { SplendorScenarioComparison } from './SplendorScenarioComparison';

export default function SplendorPreview() {
  const [buildId, setBuildId] = useState('');
  const [source, setSource] = useState('comparison');
  const loaded = useLiveQuery(async () => {
    try {
      return { archive: await playerRepository.snapshot(), error: '' };
    } catch {
      return {
        archive: null,
        error: '無法讀取本機角色配置，請確認瀏覽器儲存功能。',
      };
    }
  }, []);
  const archive = loaded?.archive;
  const builds =
    archive?.builds.filter((build) =>
      archive.characters.some(
        (character) =>
          character.id === build.characterId &&
          character.pathId === 'bellstrike_splendor',
      ),
    ) ?? [];
  const selected = builds.find((build) => build.id === buildId);
  const character =
    selected &&
    archive?.characters.find((item) => item.id === selected.characterId);
  const release = archive?.dataReleases.find(
    (entry) => entry.version.id === character?.gameVersionId,
  );
  const panel =
    archive &&
    character &&
    selected &&
    release &&
    !selected.recordedPanel?.length &&
    !selected.recordedInnerWays?.length
      ? aggregateStats({
          build: selected,
          character,
          equipment: archive.equipment,
          release,
          onlyExplicit: false,
          evaluatedAt: new Date().toISOString(),
        })
      : null;
  return (
    <section
      className="character-workspace splendor-preview"
      aria-labelledby="splendor-title"
    >
      <div className="section-heading">
        <div>
          <h1 className="page-title" id="splendor-title">
            鳴金·虹試算
          </h1>
        </div>
      </div>
      <label>
        配置來源
        <select
          value={source}
          onChange={(event) => setSource(event.target.value)}
        >
          <option value="comparison">裝備情境對照</option>
          <option value="player">玩家配置</option>
          <option value="external">外部參考</option>
        </select>
      </label>
      {source === 'comparison' && <SplendorScenarioComparison />}
      {source === 'external' && <SplendorReferencePanel />}
      {source === 'player' && loaded?.error && (
        <p role="alert">{loaded.error}</p>
      )}
      {source === 'player' && !loaded && <p>讀取本機資料中…</p>}
      {source === 'player' && archive && (
        <>
          <label htmlFor="splendor-build">選擇鳴金·虹配置</label>
          <select
            id="splendor-build"
            value={selected?.id ?? ''}
            onChange={(event) => setBuildId(event.target.value)}
          >
            <option value="">請選擇配置</option>
            {builds.map((build) => (
              <option key={build.id} value={build.id}>
                {
                  archive.characters.find(
                    (character) => character.id === build.characterId,
                  )?.name
                }{' '}
                · {build.name}
              </option>
            ))}
          </select>
          {builds.length === 0 && (
            <p>尚無鳴金·虹配置，請先至「角色與配置」建立角色或匯入備份。</p>
          )}
          {selected && character && (
            <>
              <p>
                目前角色：{character.name}；等級：{character.level ?? '未知'}
                ；資料版本：{character.gameVersionId ?? '未指定'}
              </p>
              <section className="panel" aria-label="玩家配置面板">
                <h2>裝備</h2>
                {selected.equipmentIds.length ? (
                  <ul>
                    {selected.equipmentIds.map((id) => {
                      const item = archive.equipment.find(
                        (entry) => entry.id === id,
                      );
                      return (
                        <li key={id}>
                          {item?.name ?? id} · {item?.slotId ?? '部位未知'}
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p>裝備未知。</p>
                )}
                <h2>心法</h2>
                {selected.recordedInnerWays?.length ||
                selected.innerWays.length ? (
                  <ul>
                    {selected.recordedInnerWays?.map((name, index) => (
                      <li key={'recorded-' + index}>{name} · 突破未知</li>
                    ))}
                    {selected.innerWays.map((heart) => (
                      <li key={heart.id}>
                        {heart.id} · 突破 {heart.level ?? '未知'}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>心法未知。</p>
                )}
                <h2>人物數值面板</h2>
                {selected.recordedPanel?.length ? (
                  <dl>
                    {selected.recordedPanel.map((entry) => (
                      <div key={entry.id}>
                        <dt>{entry.label}</dt>
                        <dd>
                          {entry.value}
                          {entry.unit}
                        </dd>
                      </div>
                    ))}
                  </dl>
                ) : panel && !panel.issues.length ? (
                  <dl>
                    {Object.values(panel.stats).map((stat) => (
                      <div key={stat.statId}>
                        <dt>
                          {release?.stats.find(
                            (entry) => entry.id === stat.statId,
                          )?.name ?? stat.statId}
                        </dt>
                        <dd>
                          {stat.value ?? '未知'}
                          {stat.value !== null && stat.unit}
                          {stat.status === 'ESTIMATED' && '（預估值）'}
                        </dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p>
                    {panel?.issues.join('、') || '尚無可合成的玩家面板資料。'}
                  </p>
                )}
              </section>
            </>
          )}
        </>
      )}
    </section>
  );
}
