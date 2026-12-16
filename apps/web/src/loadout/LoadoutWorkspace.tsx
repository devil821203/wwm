import { review100 } from './review-100';
import { GearDetails } from './GearDetails';
import preset from './generation-preset.json';
import {
  readGenerationSettings,
  saveGenerationSettings,
} from './loadout-generation-settings';
import {
  matchesEquipmentSlot,
  loadoutFromExistingBuild,
} from './loadout-existing';
import { previewSetAssignments, previewSetChanges } from './loadout-sets';
import { LoadoutSetControls } from './LoadoutSetControls';
import { LoadoutSetEffects } from './LoadoutSetEffects';
import {
  setGroups,
  type SetGroup,
  type SetPlan,
  type SetSelection,
} from './loadout-set-plan';
import {
  optimizeObservedSets,
  supportsObservedScenario,
} from './observed-loadout-panel';
import type { GenerationStrategy } from './loadout-generation-strategy';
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
import { resolveEquipment, type EquipmentInstance } from '@wwm/game-data';
import { playerRepository } from '../player/database';
import { readLoadoutDraft, writeLoadoutDraft } from './loadout-draft';
import {
  availableLoadoutSets,
  loadoutRulesForRelease,
  previewGeneratedLoadout,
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
      history: openLoadout(
        refreshEvidence(readLoadoutDraft(localStorage) ?? empty),
      ),
      error: '',
    };
  } catch {
    return {
      history: openLoadout(empty),
      error: '無法讀取本機草稿，原草稿已保留。',
    };
  }
}

function refreshEvidence(snapshot: LoadoutSnapshot): LoadoutSnapshot {
  if (snapshot.dataVersion !== review100.version.id) return snapshot;
  const slots = { ...snapshot.slots };
  for (const slot of loadoutSlots) {
    const entry = slots[slot];
    if (
      entry?.equipment.gameVersionId === review100.version.id &&
      entry.equipment.generation?.algorithmVersion === 'loadout-generation-v1'
    )
      slots[slot] = {
        ...entry,
        equipment: resolveEquipment(entry.equipment, review100).equipment,
      };
  }
  return { ...snapshot, slots };
}

export default function LoadoutWorkspace() {
  const [initial] = useState(startDraft);
  const [history, setHistory] = useState(initial.history);
  const [error, setError] = useState(initial.error);
  const [mode, setMode] = useState<'game' | 'sheet'>('game');
  const [selected, setSelected] = useState<LoadoutSlot>('mainWeapon');
  const [saved, setSaved] = useState(false);
  const [librarySaving, setLibrarySaving] = useState(false);
  const [libraryStatus, setLibraryStatus] = useState('');
  const [preferences] = useState(readGenerationSettings);
  const [settingsStatus, setSettingsStatus] = useState('');
  const [version, setVersion] = useState(
    initial.history.current.dataVersion ?? preferences.version,
  );
  const [modeSearch, setModeSearch] = useState(false);
  const [previewTitle, setPreviewTitle] = useState('十槽配裝預覽');
  const [quality, setQuality] = useState(preferences.quality);
  const [generationMode, setGenerationMode] = useState<
    GenerationStrategy['mode']
  >(preferences.mode);
  const [setSelectionMode, setSetSelectionMode] =
    useState<SetSelection['mode']>('auto');
  const [groupSets, setGroupSets] = useState<Partial<Record<SetGroup, string>>>(
    {},
  );
  const [singleSets, setSingleSets] = useState<SetPlan>({});
  const [mixSets, setMixSets] = useState(false);
  const [ratio, setRatio] = useState(preferences.ratio);
  const [seed, setSeed] = useState(preferences.seed);
  const [tsv, setTsv] = useState('');
  const [existingBuild, setExistingBuild] = useState('');
  const [comparison, setComparison] = useState<LoadoutSnapshot>();
  const [batch, setBatch] = useState<ReturnType<typeof previewAffixEdits>>();
  const [editError, setEditError] = useState('');
  const [allowEstimated, setAllowEstimated] = useState(
    preferences.allowEstimated,
  );
  const [preview, setPreview] =
    useState<ReturnType<typeof previewGeneratedLoadout>>();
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
  const imported = (data?.dataReleases ?? []).filter(
    (r) => r.version.id !== review100.version.id,
  );
  const releases = [...imported, review100];
  const compatible = imported.filter((r) =>
    r.equipment.some(
      (d) =>
        d.loadout?.equipmentLevel === preset.equipmentTier &&
        d.legality?.verified,
    ),
  );
  const release =
    releases.find(
      (item) => item.version.id === (version || current.dataVersion),
    ) ?? (compatible.length === 1 ? compatible[0] : review100);
  const review = release === review100;
  const maxCells = loadoutSlots.flatMap((slot) => {
    const entry = current.slots[slot];
    if (!entry || entry.locked) return [];
    return entry.equipment.affixes.flatMap((_, index) =>
      entry.lockedPositions.includes(index + 1)
        ? []
        : [{ slot, position: index + 1 }],
    );
  });
  const previewRelease = releases.find(
    (item) => item.version.id === preview?.candidate.dataVersion,
  );
  const active = current.slots[selected]?.equipment;
  const setLabel = (id?: string) =>
    release.equipmentSets?.find((s) => s.id === id)?.name ?? id ?? '未指定';
  const generationRules = loadoutRulesForRelease(release);
  const ruleIds = new Set(
    Object.values(generationRules)
      .flat()
      .map((rule) => rule.definitionId),
  );
  const qualities = [
    ...new Set(
      release.equipment
        .filter(
          (item) =>
            ruleIds.has(item.id) &&
            (item.loadout?.equipmentLevel ??
              (release.purpose === 'SYNTHETIC_TEST'
                ? item.requiredLevel
                : undefined)) === preset.equipmentTier,
        )
        .map((item) => item.quality),
    ),
  ];
  const generationQuality = qualities.includes(quality)
    ? quality
    : (qualities[0] ?? quality);
  const rulesByQuality = { ...generationRules };
  for (const slot of loadoutSlots) {
    rulesByQuality[slot] = rulesByQuality[slot]?.filter((rule) =>
      release.equipment.some(
        (def) =>
          def.id === rule.definitionId && def.quality === generationQuality,
      ),
    );
  }
  const level = current.training?.level ?? preset.characterLevel;
  const legalSets = Object.fromEntries(
    loadoutSlots.map((slot) => [
      slot,
      availableLoadoutSets(
        release,
        rulesByQuality,
        slot,
        level,
        preset.equipmentTier,
      ),
    ]),
  );
  const setOptions = (slot: LoadoutSlot) => legalSets[slot] ?? [];
  const singleSet = setOptions(selected).some(
    ({ id }) => id === singleSets[selected],
  )
    ? singleSets[selected]
    : undefined;
  const assignments: SetPlan = {};
  for (const group of Object.keys(setGroups) as SetGroup[]) {
    const id = groupSets[group];
    const slots = setGroups[group];
    if (
      id &&
      slots.every((slot) => setOptions(slot).some((set) => set.id === id))
    )
      for (const slot of slots) assignments[slot] = id;
  }
  if (mixSets) {
    for (const slot of loadoutSlots) {
      const id = singleSets[slot];
      if (id && setOptions(slot).some((set) => set.id === id))
        assignments[slot] = id;
    }
  }
  const canOptimizeSets =
    review && allowEstimated && supportsObservedScenario(current);
  const effectiveSetMode =
    setSelectionMode === 'dps' && !canOptimizeSets ? 'auto' : setSelectionMode;
  const batchAssignments = Object.fromEntries(
    loadoutSlots.flatMap((slot) => {
      const entry = current.slots[slot];
      const id = assignments[slot];
      return id && entry && !entry.locked && !entry.setLocked
        ? [[slot, id]]
        : [];
    }),
  );

  function changeSets(requested: SetPlan, title: string) {
    setBatch(undefined);
    setEditError('');
    setPreviewTitle(title);
    setPreview(
      previewSetAssignments(
        current,
        requested,
        release,
        new Date().toISOString(),
      ),
    );
  }

  function generatePreview(target?: LoadoutSlot) {
    if (!release) return;
    setBatch(undefined);
    setEditError('');
    const selection: SetSelection =
      target && singleSet
        ? { mode: 'specified', assignments: { [target]: singleSet } }
        : effectiveSetMode === 'specified'
          ? { mode: 'specified', assignments }
          : { mode: effectiveSetMode };
    setPreviewTitle(
      selection.mode === 'dps'
        ? '55 秒參考 DPS 套裝預覽'
        : target
          ? '所選部位生成預覽'
          : '十槽配裝預覽',
    );
    setPreview(
      previewGeneratedLoadout(current, {
        release,
        rules: rulesByQuality,
        level,
        setSelection: selection,
        optimizeSets: canOptimizeSets ? optimizeObservedSets : undefined,
        targetEquipmentLevel: preset.equipmentTier,
        ...(target ? { targetSlots: [target] } : {}),
        allowEstimatedValues: allowEstimated,
        strategy:
          generationMode === 'ratio'
            ? { mode: 'ratio', ratio: Number(ratio) }
            : generationMode === 'random'
              ? { mode: 'random', seed: seed.trim() ? Number(seed) : NaN }
              : { mode: generationMode },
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
    if (next.current.dataVersion !== current.dataVersion)
      setVersion(next.current.dataVersion ?? '');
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
        matchesEquipmentSlot(slot, item.slotId) &&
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
      allowEstimated,
    );
    const applied = applyLoadout(history, result);
    if (applied.ok) update(applied.history);
    else setEditError(result.issues.map((issue) => issue.message).join('；'));
  }

  function editBatch(text = tsv) {
    setPreview(undefined);
    setTsv(text);
    if (!release) return;
    const parsed = parseAffixTsv(text);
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
        allowEstimated,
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
          max || affix.valueMode === 'MAX'
            ? 'MAX'
            : (affix.current.value ?? affix.effective.value);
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
    setPreview(undefined);
    setEditError('');
    setBatch(
      previewAffixEdits(
        current,
        parseAffixTsv(text).edits,
        release,
        new Date().toISOString(),
        allowEstimated,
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

  async function saveGearToLibrary(item: EquipmentInstance) {
    if (!data || librarySaving) return;
    const existing = data.equipment.find((entry) => entry.id === item.id);
    if (existing && JSON.stringify(existing) === JSON.stringify(item)) {
      setLibraryStatus('裝備庫已有這件裝備。');
      return;
    }
    setLibrarySaving(true);
    setEditError('');
    setLibraryStatus('');
    try {
      await playerRepository.saveEquipment(
        {
          ...item,
          ...(existing
            ? { id: crypto.randomUUID(), derivedFromId: existing.id }
            : {}),
          imageIds: [],
        },
        [],
      );
      setLibraryStatus(
        existing ? '已另存工作台裝備副本。' : '已儲存至裝備庫。',
      );
    } catch (error) {
      setEditError(error instanceof Error ? error.message : '無法儲存裝備。');
    } finally {
      setLibrarySaving(false);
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
              階級{' '}
              {entry.equipment.equipmentLevel ??
                entry.equipment.tierId ??
                '未知'}{' '}
              · 品質{' '}
              {entry.equipment.quality === 'gold'
                ? '金色'
                : (entry.equipment.quality ?? '未知')}{' '}
              · 套裝 {setLabel(entry.equipment.setId)}
            </span>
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
      <div className="loadout-title">
        <h1>配裝工作台</h1>
        <span>
          {preset.school} · 等級{' '}
          {current.training?.level ?? preset.characterLevel} · 照幽{' '}
          {current.training?.worldLevel ?? preset.worldLevel}
        </span>
        <strong>{Object.keys(current.slots).length} / 10 部位</strong>
      </div>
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
      {libraryStatus && <p aria-live="polite">{libraryStatus}</p>}
      {data?.error && <p role="alert">{data.error}</p>}
      {saved && <p role="status">草稿已保存</p>}
      <fieldset className="loadout-generation">
        <legend>{preset.equipmentTier} 階裝備生成</legend>
        <label>
          規則版本
          <select
            value={release?.version.id ?? ''}
            onChange={(event) => {
              setVersion(event.target.value);
              setBatch(undefined);
              setPreview(undefined);
            }}
          >
            {releases.map((item) => (
              <option key={item.version.id} value={item.version.id}>
                {item.version.label}
              </option>
            ))}
          </select>
        </label>
        {qualities.length > 1 && (
          <label>
            生成品質
            <select
              value={generationQuality}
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
        )}
        <label>
          <input
            type="checkbox"
            checked={allowEstimated}
            onChange={(event) => {
              setAllowEstimated(event.target.checked);
              setBatch(undefined);
              setPreview(undefined);
            }}
          />
          允許預估值
        </label>
        {qualities.length > 0 && (
          <label>
            生成方式
            <select
              aria-label="生成方式"
              value={generationMode}
              onChange={(event) => {
                setGenerationMode(
                  event.target.value as GenerationStrategy['mode'],
                );
                setPreview(undefined);
              }}
            >
              <option value="max">滿值</option>
              <option value="inherit">承音</option>
              <option value="ratio">比例</option>
              <option value="random">範圍隨機值</option>
            </select>
          </label>
        )}
        {qualities.length > 0 && generationMode === 'ratio' && (
          <label>
            滿值比例
            <input
              type="number"
              min={0}
              max={1}
              step="any"
              value={ratio}
              onChange={(event) => {
                setRatio(event.target.value);
                setPreview(undefined);
              }}
            />
          </label>
        )}
        {qualities.length > 0 && generationMode === 'random' && (
          <label>
            隨機種子
            <input
              type="number"
              min={0}
              max={4294967295}
              step={1}
              value={seed}
              onChange={(event) => {
                setSeed(event.target.value);
                setPreview(undefined);
              }}
            />
          </label>
        )}
        {qualities.length > 0 && (
          <LoadoutSetControls
            mode={effectiveSetMode}
            canOptimize={canOptimizeSets}
            onMode={(next) => {
              setSetSelectionMode(next);
              setPreview(undefined);
            }}
            groupsSelected={groupSets}
            options={setOptions}
            mixed={mixSets}
            onMixed={(next) => {
              setMixSets(next);
              setPreview(undefined);
            }}
            onGroup={(group, id) => {
              setGroupSets({ ...groupSets, [group]: id });
              setPreview(undefined);
            }}
            selected={selected}
            slotLabel={labels[selected]}
            single={singleSet ?? ''}
            onSingle={(id) => {
              setSingleSets({
                ...singleSets,
                ...(selected === 'bow' || selected === 'archeryJade'
                  ? { bow: id, archeryJade: id }
                  : { [selected]: id }),
              });
              setPreview(undefined);
            }}
            onBatch={
              Object.keys(batchAssignments).length
                ? () => changeSets(batchAssignments, '批次套裝預覽')
                : undefined
            }
            onSingleSwap={
              singleSet &&
              current.slots[selected] &&
              !current.slots[selected]?.setLocked &&
              !current.slots[selected]?.locked
                ? () => changeSets({ [selected]: singleSet }, '單件套裝預覽')
                : undefined
            }
          />
        )}
        {qualities.length > 0 ? (
          <button
            className="generate-primary"
            disabled={!data}
            onClick={() => generatePreview()}
          >
            {generationMode === 'max' ? '生成滿值' : '預覽生成配裝'}
          </button>
        ) : (
          <span>此版本缺少 {preset.equipmentTier} 階生成規則。</span>
        )}
        {maxCells.length > 0 && (
          <button onClick={() => previewSelectionMax(maxCells)}>
            全部滿值
          </button>
        )}
        {qualities.length > 0 && (
          <button disabled={!release} onClick={() => generatePreview(selected)}>
            生成所選部位
          </button>
        )}
        {qualities.length > 0 && (
          <button
            onClick={() => {
              try {
                saveGenerationSettings(localStorage, {
                  version: release?.version.id ?? version,
                  quality: generationQuality,
                  mode: generationMode,
                  allowEstimated,
                  ratio,
                  seed,
                });
                setSettingsStatus('生成預設已保存。');
                setEditError('');
              } catch (failure) {
                setSettingsStatus('');
                setEditError(
                  failure instanceof Error
                    ? failure.message
                    : '無法保存生成預設。',
                );
              }
            }}
          >
            保存生成預設
          </button>
        )}
        {settingsStatus && <span aria-live="polite">{settingsStatus}</span>}
        {!review &&
          !release.equipmentDevelopment &&
          release.purpose === 'SYNTHETIC_TEST' && <span>合成測試規則</span>}
      </fieldset>
      {data && 'format' in data && data.builds.length > 0 && (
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
                setBatch(undefined);
                setPreviewTitle('DPS 候選配裝預覽');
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
          <h2>{preview.complete ? previewTitle : '配裝預覽未完成'}</h2>
          {preview.complete && previewTitle === '55 秒參考 DPS 套裝預覽' && (
            <p>鳴金·虹首領情境 · 依可計算的套裝效果排名 · 包含預估資料</p>
          )}
          <ul className="preview-grid">
            {loadoutSlots.map((slot) => {
              const before = current.slots[slot]?.equipment;
              const after = preview.candidate.slots[slot]?.equipment;
              return (
                <li key={slot}>
                  {labels[slot]}：{before?.name ?? '空槽'} →{' '}
                  {after?.name ?? '空槽'}
                  {after?.setId &&
                    ' · ' +
                      (previewRelease?.equipmentSets?.find(
                        (set) => set.id === after.setId,
                      )?.name ?? after.setId) +
                      ' (' +
                      after.setId +
                      ')'}
                  {after && (
                    <GearDetails
                      item={after}
                      before={before}
                      release={previewRelease}
                    />
                  )}
                  {!previewRelease?.equipmentEvidence &&
                    after?.affixes.some(
                      (affix) => affix.effective.status === 'ESTIMATED',
                    ) &&
                    ' · 包含預估資料'}
                </li>
              );
            })}
          </ul>
          {preview.diagnostics.some(
            (d) => d.severity === 'error' || !review,
          ) && (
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
              if (result.ok) {
                setVersion(result.history.current.dataVersion ?? '');
                update(result.history);
              } else setError('草稿內容已更新，請重新預覽。');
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
              allowEstimated={allowEstimated}
              candidate={
                preview?.complete
                  ? preview.candidate
                  : batch?.complete
                    ? batch.candidate
                    : comparison
              }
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
                      {current.slots[slot] && (
                        <small>
                          {current.slots[slot].equipment.equipmentLevel ??
                            '未知'}{' '}
                          階 ·{' '}
                          {current.slots[slot].equipment.quality === 'gold'
                            ? '金色'
                            : (current.slots[slot].equipment.quality ??
                              '未知')}{' '}
                          · {setLabel(current.slots[slot].equipment.setId)}
                          <br />
                          {current.slots[slot].locked
                            ? '已鎖定 · '
                            : current.slots[slot].setLocked
                              ? '套裝鎖定 · '
                              : current.slots[slot].lockedPositions.length
                                ? '詞條鎖定 · '
                                : ''}
                          {current.slots[slot].equipment.validation.status ===
                          'VALID'
                            ? '已驗證'
                            : current.slots[slot].equipment.validation
                                  .status === 'INVALID'
                              ? '不符規則'
                              : current.slots[slot].equipment.gameVersionId ===
                                  review100.version.id
                                ? '截圖資料'
                                : '待核對'}
                        </small>
                      )}
                    </button>
                  ))}
                </nav>
                <section aria-label={labels[selected]}>
                  <h2>{labels[selected]}</h2>
                  {renderSlot(selected)}
                  {active && (
                    <GearDetails item={active} release={release} baseOnly />
                  )}
                  {renderAffixes(selected)}
                  {active && (
                    <button
                      disabled={librarySaving || !data}
                      onClick={() => {
                        const item = current.slots[selected]?.equipment;
                        if (item) void saveGearToLibrary(item);
                      }}
                    >
                      另存至裝備庫
                    </button>
                  )}
                </section>
              </div>
            ) : (
              <LoadoutSheet
                selected={selected}
                onSelect={setSelected}
                onPaste={editBatch}
                labels={labels}
                renderEquipment={renderSlot}
                renderAffix={renderAffixes}
                availableActions={(cells) => ({
                  copy: Boolean(selectionTsv(cells, false)),
                  max: Boolean(selectionTsv(cells, true)),
                  set: cells.some(({ slot }) => {
                    const entry = current.slots[slot];
                    return (
                      entry?.equipment.gameVersionId === release.version.id &&
                      !entry.locked &&
                      !entry.setLocked
                    );
                  }),
                })}
                onCopy={copySelection}
                onMax={previewSelectionMax}
                sets={(cells) =>
                  release.equipmentSets?.filter(
                    (set) =>
                      set.verified &&
                      cells.every(({ slot }) =>
                        release.equipment.some(
                          (def) =>
                            def.loadout?.slot === slot && def.setId === set.id,
                        ),
                      ),
                  ) ?? []
                }
                onSet={(cells, setId) => {
                  if (!release) return;
                  setBatch(undefined);
                  setPreviewTitle('批次套裝預覽');
                  setPreview(
                    previewSetChanges(
                      current,
                      cells.map((cell) => cell.slot),
                      setId,
                      release,
                      new Date().toISOString(),
                    ),
                  );
                }}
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
                <button
                  disabled={!release || !tsv.trim()}
                  onClick={() => editBatch()}
                >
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
        <LoadoutSetEffects
          snapshot={preview?.complete ? preview.candidate : current}
          release={
            preview?.complete && previewRelease ? previewRelease : release
          }
        />
      )}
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
      {data?.builds.length ? (
        <fieldset className="loadout-generation">
          <legend>既有角色配置</legend>
          <label>
            工作台匯入來源
            <select
              value={existingBuild}
              onChange={(event) => setExistingBuild(event.target.value)}
            >
              <option value="">選擇既有配置</option>
              {data.builds.map((build) => (
                <option key={build.id} value={build.id}>
                  {build.name}
                </option>
              ))}
            </select>
          </label>
          <button
            disabled={!existingBuild}
            onClick={() => {
              const build = data.builds.find(
                (item) => item.id === existingBuild,
              );
              if (!build) return;
              const result = loadoutFromExistingBuild(current, data, build);
              if (result.unmapped.length) {
                setPreview(undefined);
                setEditError('部位未知或重複：' + result.unmapped.join('、'));
                return;
              }
              setEditError('');
              setBatch(undefined);
              setPreviewTitle('既有配置預覽');
              setPreview({
                candidate: result.candidate,
                complete: true,
                baseRevision: current.revision,
                diagnostics: [],
              });
            }}
          >
            預覽既有配置
          </button>
        </fieldset>
      ) : null}
      <LoadoutPlanLibrary
        releases={imported}
        draft={current}
        onCompare={setComparison}
        onLoad={(snapshot) => {
          setVersion(snapshot.dataVersion ?? '');
          const loaded = applyLoadout(history, {
            baseRevision: current.revision,
            candidate: {
              ...refreshEvidence(snapshot),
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
          <p>
            {current.dataVersion ?? '草稿未指定版本'} →{' '}
            {comparison.dataVersion ?? '方案未指定版本'}
          </p>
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
