import { useState, type FormEvent } from 'react';
import type { PlayerArchive } from '@wwm/game-data';
import {
  defaultTrainingTheory,
  decodeTrainingTheory,
  resonanceSlots,
  type TrainingTheory,
} from './loadout-training';
import type { LoadoutSlot } from './loadout-history';

export function LoadoutTraining({
  archive,
  theory = defaultTrainingTheory,
  revision,
  labels,
  onSave,
}: {
  archive: Pick<PlayerArchive, 'builds' | 'characters' | 'dataReleases'>;
  theory?: TrainingTheory;
  revision: number;
  labels: Record<LoadoutSlot, string>;
  onSave: (next: TrainingTheory) => void;
}) {
  const [actualId, setActualId] = useState('');
  const [error, setError] = useState('');
  const actual = archive.builds.find((build) => build.id === actualId);
  const character = archive.characters.find(
    (item) => item.id === actual?.characterId,
  );
  const release = archive.dataReleases.find(
    (item) => item.version.id === character?.gameVersionId,
  );

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const text = (key: string) => String(fields.get(key) ?? '').trim();
    const number = (key: string) => (text(key) ? Number(text(key)) : null);
    try {
      onSave(
        decodeTrainingTheory({
          level: number('level'),
          worldLevel: number('worldLevel'),
          breakthrough: text('breakthrough'),
          martialArts: [0, 1].map((i) => ({
            name: text('martial' + i),
            rank: number('rank' + i),
          })),
          innerWays: [0, 1, 2, 3].map((i) => text('inner' + i)),
          armory: text('armory') || null,
          fiveTones: [0, 1, 2, 3, 4].map((i) => number('tone' + i)),
          resonance: Object.fromEntries(
            resonanceSlots.flatMap((slot) => {
              const value = number(slot);
              return value === null ? [] : [[slot, value]];
            }),
          ),
        }),
      );
      setError('');
    } catch {
      setError('請檢查養成欄位；疊音須為 0–75 的整數。');
    }
  }

  return (
    <details className="panel" aria-label="角色養成">
      <summary>角色養成</summary>
      <h2>實際配置</h2>
      <label>
        已保存配置
        <select
          value={actualId}
          onChange={(event) => setActualId(event.target.value)}
        >
          <option value="">選擇配置</option>
          {archive.builds.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </label>
      {actual && (
        <dl>
          <dt>角色等級／突破</dt>
          <dd>
            {character?.level ?? '未知'}／{character?.realm || '未知'}
          </dd>
          <dt>武學及重數</dt>
          <dd>
            {actual.martialArts
              .map(
                (art) =>
                  (release?.martialArts.find((item) => item.id === art.id)
                    ?.name ?? art.id) +
                  ' ' +
                  (art.level ?? '未知'),
              )
              .join('、') || '未知'}
          </dd>
          <dt>心法</dt>
          <dd>
            {(actual.recordedInnerWays ?? [])
              .concat(
                actual.innerWays.map(
                  (way) => way.id + ' ' + (way.level ?? '未知'),
                ),
              )
              .join('、') || '未知'}
          </dd>
          <dt>武庫、世界等級、疊音與五音</dt>
          <dd>未記錄</dd>
        </dl>
      )}
      <form key={revision} onSubmit={submit}>
        <fieldset className="loadout-generation">
          <legend>理論設定</legend>
          <label>
            角色等級
            <input
              name="level"
              type="number"
              min={1}
              defaultValue={theory.level ?? ''}
            />
          </label>
          <label>
            世界等級
            <input
              name="worldLevel"
              type="number"
              min={1}
              defaultValue={theory.worldLevel ?? ''}
            />
          </label>
          <label>
            突破
            <input
              name="breakthrough"
              maxLength={100}
              defaultValue={theory.breakthrough}
            />
          </label>
          {theory.martialArts.map((art, i) => (
            <div key={i}>
              <label>
                {i === 0 ? '主武學' : '副武學'}
                <input
                  name={'martial' + i}
                  maxLength={100}
                  defaultValue={art.name}
                />
              </label>
              <label>
                武學 {i + 1} 重數
                <input
                  name={'rank' + i}
                  type="number"
                  min={1}
                  defaultValue={art.rank ?? ''}
                />
              </label>
            </div>
          ))}
          {theory.innerWays.map((way, i) => (
            <label key={i}>
              心法 {i + 1}
              <input name={'inner' + i} maxLength={100} defaultValue={way} />
            </label>
          ))}
          <label>
            武庫
            <select name="armory" defaultValue={theory.armory ?? ''}>
              <option value="">未知</option>
              <option value="general">通用</option>
              <option value="splendor">鳴金</option>
            </select>
          </label>
          {theory.fiveTones.map((tone, i) => (
            <label key={i}>
              五音 {i + 1}
              <input
                name={'tone' + i}
                type="number"
                min={0}
                defaultValue={tone ?? ''}
              />
            </label>
          ))}
          {resonanceSlots.map((slot) => (
            <label key={slot}>
              {labels[slot]}疊音
              <input
                name={slot}
                type="number"
                min={0}
                max={75}
                defaultValue={theory.resonance[slot] ?? ''}
              />
            </label>
          ))}
          <button type="submit">保存理論養成</button>
        </fieldset>
      </form>
      <p>
        理論設定屬於配裝草稿。五音、75
        層防具及缺少版本規則的效果未計入人物面板。
      </p>
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
