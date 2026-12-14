import { LoadoutTraining } from './LoadoutTraining';
import { LoadoutLayout } from './LoadoutLayout';
import { LoadoutOptimization } from './LoadoutOptimization';
import { LoadoutSheet, type AffixCell } from './LoadoutSheet';
import { LoadoutPlanLibrary } from './LoadoutPlanLibrary';
import { LoadoutAffixEditor } from './LoadoutAffixEditor';
import {
  parseAffixTsv,
  previewAffixEdits,
  type AffixEdit,
} from './loadout-affixes';
import { LoadoutPanel } from './LoadoutPanel';
import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { EquipmentInstance } from '@wwm/game-data';
import { playerRepository } from '../player/database';
import { readLoadoutDraft, writeLoadoutDraft } from './loadout-draft';
import {
  loadoutRulesForRelease,
  previewMaxLoadout,
} from './loadout-generation';
import {
  applyLoadout,
  loadoutSlots,
  openLoadout,
  redoLoadout,
  undoLoadout,
  type LoadoutHistory,
  type LoadoutSlot,
  type LoadoutSnapshot,
} from './loadout-history';

const labels: Record<LoadoutSlot, string> = {
  mainWeapon: '主武器',
  offWeapon: '副武器',
  head: '頭盔',
  chest: '衣服',
  wrist: '腕甲',
  legs: '脛甲',
  ring: '環',
  pendant: '佩',
  bow: '弓箭',
  archeryJade: '射玦',
};
const supportedKinds: Record<LoadoutSlot, string[]> = {
  mainWeapon: ['sword', 'spear', 'weapon', 'mainweapon'],
  offWeapon: ['sword', 'spear', 'weapon', 'offweapon'],
  head: ['head'],
  chest: ['chest'],
  wrist: ['wrist'],
  legs: ['legs'],
  ring: ['ring'],
  pendant: ['pendant'],
  bow: ['bow'],
  archeryJade: ['archery-jade', 'archeryjade'],
};

function startDraft() {
  const empty: LoadoutSnapshot = {
    schemaVersion: 1,
    revision: 0,
    characterProfileId: 'local-draft',
    dataVersion: null,
    slots: {},
  };
  try {
    return {
      history: openLoadout(readLoadoutDraft(localStorage) ?? empty),
      error: '',
    };
  } catch {
    return {
      history: openLoadout(empty),
      error: '無法讀取本機草稿，原草稿已保留。',
    };
  }
}

export default function LoadoutWorkspace() {
  const [initial] = useState(startDraft);
  const [history, setHistory] = useState(initial.history);
  const [error, setError] = useState(initial.error);
  const [mode, setMode] = useState<'game' | 'sheet'>('game');
  const [selected, setSelected] = useState<LoadoutSlot>('mainWeapon');
  const [saved, setSaved] = useState(false);
  const [version, setVersion] = useState('');
  const [modeSearch, setModeSearch] = useState(false);
  const [optimizationPreview, setOptimizationPreview] = useState(false);
  const [quality, setQuality] = useState('gold');
  const [tsv, setTsv] = useState('');
  const [comparison, setComparison] = useState<LoadoutSnapshot>();
  const [batch, setBatch] = useState<ReturnType<typeof previewAffixEdits>>();
  const [editError, setEditError] = useState('');
  const [allowEstimated, setAllowEstimated] = useState(true);
  const [preview, setPreview] =
    useState<ReturnType<typeof previewMaxLoadout>>();
  const data = useLiveQuery(async () => {
    try {
      return { ...(await playerRepository.snapshot()), error: '' };
    } catch {
      return {
        equipment: [],
        dataReleases: [],
        builds: [],
        characters: [],
        error: '無法讀取裝備庫。',
      };
    }
  }, []);
  const { current } = history;
  const releases = data?.dataReleases ?? [];
  const release =
    releases.find(
      (item) => item.version.id === (version || current.dataVersion),
    ) ?? (releases.length === 1 ? releases[0] : undefined);
  const qualities = [
    ...new Set([
      'gold',
      ...(release?.equipment.map((item) => item.quality) ?? []),
    ]),
  ];

  function generatePreview() {
    if (!release) return;
    setOptimizationPreview(false);
    const rules = loadoutRulesForRelease(release);
    for (const slot of loadoutSlots) {
      rules[slot] = rules[slot]?.filter((rule) =>
        release.equipment.some(
          (def) => def.id === rule.definitionId && def.quality === quality,
        ),
      );
    }
    setPreview(
      previewMaxLoadout(current, {
        release,
        rules,
        level: 100,
        allowEstimatedValues: allowEstimated,
        evaluatedAt: new Date().toISOString(),
        makeId: () => crypto.randomUUID(),
      }),
    );
  }

  function save(snapshot: LoadoutSnapshot) {
    if (initial.error) return;
    try {
      writeLoadoutDraft(localStorage, snapshot);
      setSaved(true);
      setError('');
    } catch {
      setSaved(false);
      setError('草稿保存失敗。');
    }
  }

  function update(next: LoadoutHistory) {
    setHistory(next);
    setComparison(undefined);
    setBatch(undefined);
    setEditError('');
    setPreview(undefined);
    save(next.current);
  }

  function edit(
    slot: LoadoutSlot,
    entry: LoadoutSnapshot['slots'][LoadoutSlot],
  ) {
    const slots = { ...current.slots };
    if (entry) slots[slot] = entry;
    else delete slots[slot];
    const result = applyLoadout(history, {
      baseRevision: current.revision,
      candidate: { ...current, slots },
      complete: true,
    });
    if (result.ok) update(result.history);
  }

  function options(slot: LoadoutSlot) {
    return (data?.equipment ?? []).filter(
      (item) =>
        item.slotId &&
        supportedKinds[slot].includes(item.slotId) &&
        !loadoutSlots.some(
          (other) =>
            other !== slot && current.slots[other]?.equipment.id === item.id,
        ),
    );
  }

  function equip(slot: LoadoutSlot, item?: EquipmentInstance) {
    const previous = current.slots[slot];
    if (
      previous?.locked ||
      previous?.setLocked ||
      previous?.lockedPositions.length
    )
      return;
    edit(
      slot,
      item
        ? {
            equipment: item,
            locked: false,
            setLocked: false,
            lockedPositions: [],
          }
        : undefined,
    );
  }

  function editAffix(change: AffixEdit) {
    if (!release) return;
    const result = previewAffixEdits(
      current,
      [change],
      release,
      new Date().toISOString(),
    );
    const applied = applyLoadout(history, result);
    if (applied.ok) update(applied.history);
    else setEditError(result.issues.map((issue) => issue.message).join('；'));
  }

  function editBatch() {
    if (!release) return;
    const parsed = parseAffixTsv(tsv);
    if (parsed.issues.length) {
      setBatch({
        baseRevision: current.revision,
        candidate: current,
        complete: false,
        issues: parsed.issues,
      });
      return;
    }
    setBatch(
      previewAffixEdits(
        current,
        parsed.edits,
        release,
        new Date().toISOString(),
      ),
    );
  }

  function renderAffixes(slot: LoadoutSlot, onlyPosition?: number) {
    const entry = current.slots[slot];
    if (!entry) return null;
    return (
      <LoadoutAffixEditor
        slot={slot}
        entry={entry}
        release={release}
        revision={current.revision}
        onlyPosition={onlyPosition}
        onEdit={editAffix}
        onLock={(position, lock) =>
          edit(slot, {
            ...entry,
            lockedPositions: lock
              ? [...entry.lockedPositions, position].sort((a, b) => a - b)
              : entry.lockedPositions.filter((index) => index !== position),
          })
        }
      />
    );
  }

  function selectionTsv(cells: AffixCell[], max: boolean) {
    return cells
      .flatMap(({ slot, position }) => {
        const entry = current.slots[slot];
        const affix = entry?.equipment.affixes[position - 1];
        if (
          !entry ||
          !affix ||
          (max && (entry.locked || entry.lockedPositions.includes(position)))
        )
          return [];
        const value =
          max || affix.valueMode === 'MAX' ? 'MAX' : affix.current.value;
        return value === null
          ? []
          : [[slot, position, affix.affixId, value].join('\t')];
      })
      .join('\n');
  }

  function previewSelectionMax(cells: AffixCell[]) {
    if (!release) return;
    const text = selectionTsv(cells, true);
    if (!text) {
      setEditError('沒有可填滿值的未鎖定詞條。');
      return;
    }
    setMode('sheet');
    setTsv(text);
    setEditError('');
    setBatch(
      previewAffixEdits(
        current,
        parseAffixTsv(text).edits,
        release,
        new Date().toISOString(),
      ),
    );
  }

  async function copySelection(cells: AffixCell[]) {
    const text = selectionTsv(cells, false);
    if (!text) return;
    setTsv(text);
    setBatch(undefined);
    setEditError('');
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      setEditError('剪貼簿無法寫入，可從 TSV 欄位複製。');
    }
  }

  function renderSlot(slot: LoadoutSlot) {
    const entry = current.slots[slot];
    const available = options(slot);
    const currentId = entry?.equipment.id;
    const canReplace =
      !entry?.locked && !entry?.setLocked && !entry?.lockedPositions.length;
    return (
      <>
        <label>
          <span>裝備</span>
          <select
            aria-label={labels[slot] + '裝備'}
            disabled={!canReplace}
            value={currentId ?? ''}
            onChange={(event) =>
              equip(
                slot,
                available.find((item) => item.id === event.target.value),
              )
            }
          >
            <option value="">空槽</option>
            {currentId && !available.some((item) => item.id === currentId) && (
              <option value={currentId}>
                {entry?.equipment.name ?? currentId}
              </option>
            )}
            {available.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name ?? item.id}
              </option>
            ))}
          </select>
        </label>
        {entry && (
          <>
            <label>
              <input
                type="checkbox"
                checked={entry.locked}
                onChange={(event) =>
                  edit(slot, { ...entry, locked: event.target.checked })
                }
              />
              鎖定部位
            </label>
            <label>
              <input
                type="checkbox"
                checked={entry.setLocked}
                disabled={entry.locked}
                onChange={(event) =>
                  edit(slot, { ...entry, setLocked: event.target.checked })
                }
              />
              鎖定套裝
            </label>
            <span>
              {entry.equipment.validation.status === 'VALID'
                ? '已驗證'
                : '待核對'}
            </span>
          </>
        )}
      </>
    );
  }

  return (
    <section className="panel loadout-workspace" aria-label="配裝工作台">
      <h1>配裝工作台</h1>
      <div className="loadout-toolbar">
        <button aria-pressed={mode === 'game'} onClick={() => setMode('game')}>
          遊戲式
        </button>
        <button
          aria-pressed={mode === 'sheet'}
          onClick={() => setMode('sheet')}
        >
          試算表式
        </button>
        <button
          disabled={!history.past.length}
          onClick={() => update(undoLoadout(history))}
        >
          復原
        </button>
        <button
          disabled={!history.future.length}
          onClick={() => update(redoLoadout(history))}
        >
          重做
        </button>
      </div>
      {error && (
        <p role="alert">
          {error}
          {!initial.error && (
            <button onClick={() => save(current)}>重試保存</button>
          )}
        </p>
      )}
      {editError && <p role="alert">{editError}</p>}
      {data?.error && <p role="alert">{data.error}</p>}
      {saved && <p role="status">草稿已保存</p>}
      <fieldset className="loadout-generation">
        <legend>100 階滿值生成</legend>
        <label>
          規則版本
          <select
            value={release?.version.id ?? ''}
            onChange={(event) => {
              setVersion(event.target.value);
              setPreview(undefined);
            }}
          >
            <option value="" disabled>
              選擇規則版本
            </option>
            {releases.map((item) => (
              <option key={item.version.id} value={item.version.id}>
                {item.version.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          生成品質
          <select
            value={quality}
            onChange={(event) => {
              setQuality(event.target.value);
              setPreview(undefined);
            }}
          >
            {qualities.map((item) => (
              <option key={item} value={item}>
                {item === 'gold' ? '金色' : item}
              </option>
            ))}
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            checked={allowEstimated}
            onChange={(event) => {
              setAllowEstimated(event.target.checked);
              setPreview(undefined);
            }}
          />
          允許預估值
        </label>
        <button disabled={!release} onClick={generatePreview}>
          生成滿值
        </button>
        <button
          disabled={!release || !Object.keys(current.slots).length}
          onClick={() =>
            previewSelectionMax(
              loadoutSlots.flatMap((slot) =>
                (current.slots[slot]?.equipment.affixes ?? []).map(
                  (_, index) => ({ slot, position: index + 1 }),
                ),
              ),
            )
          }
        >
          全部滿值
        </button>
        {!releases.length && (
          <p>
            缺少版本化裝備規則。可由「角色與配置」匯入包含位置詞池的版本資料。
          </p>
        )}
        {release?.purpose === 'SYNTHETIC_TEST' && <p>合成測試規則</p>}
      </fieldset>
      {data && 'format' in data && (
        <>
          <button
            aria-expanded={modeSearch}
            onClick={() => setModeSearch((open) => !open)}
          >
            DPS 最佳化
          </button>
          {modeSearch && (
            <LoadoutOptimization
              archive={data}
              snapshot={current}
              onPreview={(candidate) => {
                setOptimizationPreview(true);
                setPreview({
                  baseRevision: current.revision,
                  candidate,
                  complete: true,
                  diagnostics: [],
                });
              }}
            />
          )}
        </>
      )}
      {preview && (
        <section aria-label="配裝生成預覽">
          <h2>
            {preview.complete
              ? optimizationPreview
                ? 'DPS 候選配裝預覽'
                : '十槽配裝預覽'
              : '配裝預覽未完成'}
          </h2>
          <ul>
            {loadoutSlots.map((slot) => {
              const before = current.slots[slot]?.equipment;
              const after = preview.candidate.slots[slot]?.equipment;
              return (
                <li key={slot}>
                  {labels[slot]}：{before?.name ?? '空槽'} →{' '}
                  {after?.name ?? '空槽'}
                  {after?.setId && ' · ' + after.setId}
                  {after?.affixes.some(
                    (affix) => affix.effective.status === 'ESTIMATED',
                  ) && ' · 包含預估資料'}
                </li>
              );
            })}
          </ul>
          {preview.diagnostics.length > 0 && (
            <ul aria-label="配裝診斷">
              {preview.diagnostics.map(({ slot, message }) => (
                <li key={slot}>
                  {labels[slot]}：{message}
                </li>
              ))}
            </ul>
          )}
          <button
            disabled={!preview.complete}
            onClick={() => {
              const result = applyLoadout(history, preview);
              if (result.ok) update(result.history);
              else setError('草稿內容已更新，請重新預覽。');
            }}
          >
            套用配裝
          </button>
          <button onClick={() => setPreview(undefined)}>取消預覽</button>
        </section>
      )}
      <LoadoutLayout
        gameMode={mode === 'game'}
        panel={
          data && (
            <LoadoutPanel
              data={data}
              snapshot={current}
              candidate={preview?.complete ? preview.candidate : comparison}
            />
          )
        }
        main={
          <>
            {mode === 'game' ? (
              <div className="loadout-game">
                <nav aria-label="裝備部位">
                  {loadoutSlots.map((slot) => (
                    <button
                      key={slot}
                      aria-pressed={slot === selected}
                      onClick={() => setSelected(slot)}
                    >
                      {labels[slot]} ·{' '}
                      {current.slots[slot]?.equipment.name ??
                        (current.slots[slot] ? '已配置' : '空槽')}
                    </button>
                  ))}
                </nav>
                <section aria-label={labels[selected]}>
                  <h2>{labels[selected]}</h2>
                  {renderSlot(selected)}
                  {renderAffixes(selected)}
                </section>
              </div>
            ) : (
              <LoadoutSheet
                labels={labels}
                renderEquipment={renderSlot}
                renderAffix={renderAffixes}
                onCopy={copySelection}
                onMax={previewSelectionMax}
              />
            )}
            {mode === 'sheet' && (
              <section aria-label="批次編輯">
                <label>
                  貼上詞條 TSV
                  <textarea
                    value={tsv}
                    onChange={(event) => {
                      setTsv(event.target.value);
                      setBatch(undefined);
                    }}
                  />
                </label>
                <p>
                  每列依序貼上部位 ID、位置 1–6、詞條 ID、原始數值或 MAX。欄位以
                  Tab 分隔。
                </p>
                <details>
                  <summary>部位 ID</summary>
                  <ul>
                    {loadoutSlots.map((slot) => (
                      <li key={slot}>
                        {labels[slot]}：{slot}
                      </li>
                    ))}
                  </ul>
                </details>
                <button disabled={!release || !tsv.trim()} onClick={editBatch}>
                  預覽批次編輯
                </button>
                {batch && (
                  <section aria-label="批次編輯預覽">
                    {batch.issues.length > 0 ? (
                      <ul>
                        {batch.issues.map((issue, index) => (
                          <li key={index}>
                            第 {issue.row} 列：{issue.message}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <table>
                        <thead>
                          <tr>
                            <th>部位</th>
                            <th>位置</th>
                            <th>詞條</th>
                            <th>套用前</th>
                            <th>套用後</th>
                          </tr>
                        </thead>
                        <tbody>
                          {parseAffixTsv(tsv).edits.map((change) => {
                            const before =
                              current.slots[change.slot]?.equipment.affixes[
                                change.position - 1
                              ];
                            const after =
                              batch.candidate.slots[change.slot]?.equipment
                                .affixes[change.position - 1];
                            return (
                              <tr key={change.slot + ':' + change.position}>
                                <td>{labels[change.slot]}</td>
                                <td>{change.position}</td>
                                <td>{change.affixId}</td>
                                <td>{before?.effective.value ?? '未知'}</td>
                                <td>{after?.effective.value ?? '未知'}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    )}
                    <button
                      disabled={!batch.complete}
                      onClick={() => {
                        const result = applyLoadout(history, batch);
                        if (result.ok) update(result.history);
                      }}
                    >
                      套用批次編輯
                    </button>
                    <button onClick={() => setBatch(undefined)}>
                      取消批次編輯
                    </button>
                  </section>
                )}
              </section>
            )}
          </>
        }
      />
      {data && (
        <LoadoutTraining
          archive={data}
          labels={labels}
          theory={current.training}
          revision={current.revision}
          onSave={(training) => {
            const result = applyLoadout(history, {
              baseRevision: current.revision,
              candidate: { ...current, training },
              complete: true,
            });
            if (result.ok) update(result.history);
          }}
        />
      )}
      <LoadoutPlanLibrary
        draft={current}
        onCompare={setComparison}
        onLoad={(snapshot) => {
          const loaded = applyLoadout(history, {
            baseRevision: current.revision,
            candidate: {
              ...snapshot,
              characterProfileId: current.characterProfileId,
            },
            complete: true,
          });
          if (loaded.ok) update(loaded.history);
        }}
      />
      {comparison && (
        <section aria-label="已存方案比較">
          <h2>方案與目前草稿</h2>
          <ul>
            {loadoutSlots.map((slot) => {
              const left = current.slots[slot]?.equipment;
              const right = comparison.slots[slot]?.equipment;
              return (
                <li key={slot}>
                  {labels[slot]}：{left?.name ?? left?.id ?? '空槽'} →{' '}
                  {right?.name ?? right?.id ?? '空槽'}
                </li>
              );
            })}
          </ul>
          <button onClick={() => setComparison(undefined)}>關閉比較</button>
        </section>
      )}
    </section>
  );
}
