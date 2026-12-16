import { review100, reviewGaps } from './review-100';
import { PanelReference } from './PanelReference';
import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { playerRepository } from '../player/database';
import level100 from '../../../../data/staging/equipment-affixes/100.json';
import { loadoutSlots } from './loadout-history';
import { loadoutRulesForRelease } from './loadout-generation';

export default function LoadoutDataWorkspace() {
  const [version, setVersion] = useState('');
  const result = useLiveQuery(async () => {
    try {
      return {
        releases: (await playerRepository.snapshot()).dataReleases,
        error: '',
      };
    } catch {
      return { releases: [], error: '無法讀取本機版本。' };
    }
  });
  const releases = result?.releases ?? [];
  const release = releases.find((item) => item.version.id === version);
  const rules = release ? loadoutRulesForRelease(release) : null;

  return (
    <section className="panel" aria-label="配裝資料維護">
      <h1>配裝資料維護</h1>
      {result?.error && <p role="alert">{result.error}</p>}
      <section aria-label="可用版本">
        <h2>可用版本</h2>
        <label>
          版本與來源
          <select
            value={version}
            onChange={(event) => setVersion(event.target.value)}
          >
            <option value="">選擇版本</option>
            {releases.map((item) => (
              <option key={item.version.id} value={item.version.id}>
                {item.version.label}
              </option>
            ))}
          </select>
        </label>
        {result && !releases.length && (
          <p>目前沒有可用版本。可使用「角色與配置」檢查並匯入備份。</p>
        )}
        {release && rules && (
          <>
            <p>
              {release.version.id} ·{' '}
              {release.equipmentDevelopment
                ? '裝備開發資料（Build 待核）'
                : release.purpose === 'SYNTHETIC_TEST'
                  ? '合成測試資料'
                  : '遊戲版本資料'}
            </p>
            <details>
              <summary>位置詞池（100 階）</summary>
              <ul>
                {loadoutSlots.map((slot) => {
                  const available = (rules[slot] ?? []).filter((rule) =>
                    release.equipment.some(
                      (def) =>
                        def.id === rule.definitionId &&
                        (def.loadout?.equipmentLevel ?? def.requiredLevel) ===
                          100,
                    ),
                  );
                  return (
                    <li key={slot}>
                      {slot} ·{' '}
                      {available.length
                        ? available
                            .map(
                              (rule) =>
                                rule.definitionId +
                                '（' +
                                rule.sourceIds.join('、') +
                                '）',
                            )
                            .join('；')
                        : '未知：缺少位置規則'}
                    </li>
                  );
                })}
              </ul>
            </details>
            <details>
              <summary>詞條上限（{release.affixCaps.length} 筆）</summary>
              <ul>
                {release.affixCaps.map((rule) => {
                  const v = rule.maximum;
                  const name =
                    release.affixes.find((affix) => affix.id === rule.affixId)
                      ?.name ?? rule.affixId;
                  return (
                    <li key={rule.id}>
                      {name} · {rule.tierId} · {rule.quality} · 調律{' '}
                      {rule.tuningStage ?? '未知'}：{v.value ?? '未知'}
                      {v.value !== null && ' ' + rule.unit}
                      {v.status === 'ESTIMATED' &&
                        '（預估值 · ' + v.formulaId + '）'}
                      {v.status === 'RECORDED' && '（已記錄）'}
                      {'sourceIds' in v && ' · ' + v.sourceIds.join('、')}
                    </li>
                  );
                })}
              </ul>
            </details>
            <details>
              <summary>來源（{release.sources.length} 筆）</summary>
              <ul>
                {release.sources.map((source) => (
                  <li key={source.id}>
                    {source.title} · {source.id} · {source.confidence} ·{' '}
                    {source.licenseStatus} · {source.retrievedAt}
                  </li>
                ))}
              </ul>
            </details>
          </>
        )}
      </section>
      <section aria-label="100 階待審核資料">
        <h2>100 階待審核資料</h2>
        <p>{reviewGaps}</p>
        <p>
          全奇術增傷 11.4%（預估值） · 依 UI v2 REQUIREMENTS.md 指定，原始比例
          0.114，適用部位待核，未加入詞池。
        </p>
        <details>
          <summary>本機生成詞池與來源 · {review100.version.id}</summary>
          {review100.sources.map((s) => (
            <p key={s.id}>
              <a href={s.url}>{s.title}</a> · {s.id} · SHA-256 {s.rawHash}
            </p>
          ))}
          {review100.equipment.map((d) => (
            <details key={d.id}>
              <summary>
                {d.name} · {d.loadout?.slot}
              </summary>
              {d.loadout?.positions.map((pool, i) => (
                <p key={i}>
                  {i + 1} ·{' '}
                  {pool
                    .map(
                      (id) => review100.affixes.find((a) => a.id === id)?.name,
                    )
                    .join('、')}
                </p>
              ))}
            </details>
          ))}
        </details>
        <p>
          適用遊戲版本：{level100.gameBuild ?? '未知'} · 調律階段：
          {level100.tuningStage ?? '未知'} · 完整位置詞池：
          {level100.slotListsComplete ? '已記錄' : '未知'}
        </p>
        <p>
          來源：{level100.sources.screenshots}，部位觀察：
          {level100.sources.slotObservations}
        </p>
        <dl>
          {level100.maxima.map((entry) => (
            <div key={entry.screenshotAffix}>
              <dt>{entry.affixes.join('、')}</dt>
              <dd>
                {entry.value}
                {entry.unit ?? ''} · 待審核
              </dd>
            </div>
          ))}
        </dl>
      </section>
      <PanelReference />
    </section>
  );
}
