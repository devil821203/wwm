import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { EquipmentInstance } from '@wwm/game-data';
import { playerRepository } from '../player/database';
import { readLoadoutDraft, writeLoadoutDraft } from './loadout-draft';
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
  const data = useLiveQuery(async () => {
    try {
      return {
        equipment: (await playerRepository.snapshot()).equipment,
        error: '',
      };
    } catch {
      return { equipment: [], error: '無法讀取裝備庫。' };
    }
  }, []);
  const { current } = history;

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
      {data?.error && <p role="alert">{data.error}</p>}
      {saved && <p role="status">草稿已保存</p>}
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
          </section>
        </div>
      ) : (
        <div
          className="loadout-table"
          tabIndex={0}
          role="region"
          aria-label="配裝表格"
        >
          <table>
            <thead>
              <tr>
                <th scope="col">部位</th>
                <th scope="col">裝備與鎖定</th>
              </tr>
            </thead>
            <tbody>
              {loadoutSlots.map((slot) => (
                <tr key={slot}>
                  <th scope="row">{labels[slot]}</th>
                  <td>{renderSlot(slot)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
