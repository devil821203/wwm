import type { GameDataRelease } from '@wwm/game-data';
import { useState } from 'react';
import { loadoutSlots, type LoadoutSnapshot } from './loadout-history';
import {
  exportLoadoutPlan,
  parseLoadoutPlan,
  readLoadoutPlans,
  saveLoadoutPlan,
  type NamedLoadout,
} from './loadout-plans';

function start() {
  try {
    return { plans: readLoadoutPlans(localStorage), error: '' };
  } catch {
    return { plans: [], error: '無法讀取方案庫，原內容已保留。' };
  }
}

export function LoadoutPlanLibrary({
  draft,
  releases,
  onLoad,
  onCompare,
}: {
  draft: LoadoutSnapshot;
  releases: readonly GameDataRelease[];
  onLoad: (snapshot: LoadoutSnapshot) => void;
  onCompare: (snapshot: LoadoutSnapshot) => void;
}) {
  const [initial] = useState(start);
  const [plans, setPlans] = useState(initial.plans);
  const [error, setError] = useState(initial.error);
  const [selected, setSelected] = useState('');
  const [name, setName] = useState('');
  const [status, setStatus] = useState('');
  const plan = plans.find((item) => item.id === selected);

  function save(plan: NamedLoadout) {
    try {
      setPlans(saveLoadoutPlan(localStorage, plan));
      setSelected(plan.id);
      setError('');
      setStatus('方案已保存');
    } catch (failure) {
      setStatus('');
      setError(
        failure instanceof Error ? failure.message : '無法保存配裝方案。',
      );
    }
  }

  function saveVersion(title: string, snapshot: LoadoutSnapshot) {
    save({
      id: crypto.randomUUID(),
      name: title,
      createdAt: new Date().toISOString(),
      snapshot,
    });
  }

  function download(item: NamedLoadout) {
    const url = URL.createObjectURL(
      new Blob([exportLoadoutPlan(item)], { type: 'application/json' }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = 'wwm-loadout-' + item.id + '.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <fieldset className="loadout-generation">
      <legend>方案庫</legend>
      <label>
        方案名稱
        <input
          value={name}
          maxLength={80}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <button
        disabled={!name.trim()}
        onClick={() => saveVersion(name.trim(), draft)}
      >
        另存方案
      </button>
      <label>
        已存方案
        <select
          value={selected}
          onChange={(event) => {
            setSelected(event.target.value);
            setStatus('');
          }}
        >
          <option value="">選擇方案</option>
          {plans.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name} · {item.createdAt.replace('T', ' ').slice(0, 19)} UTC
            </option>
          ))}
        </select>
      </label>
      {plan && (
        <>
          <p>
            {loadoutSlots.filter((slot) => plan.snapshot.slots[slot]).length}{' '}
            個已配置部位 · {plan.snapshot.dataVersion ?? '未指定版本'}
          </p>
          <button onClick={() => onCompare(plan.snapshot)}>比較方案</button>
          <button onClick={() => onLoad(plan.snapshot)}>載入方案</button>
          <button
            onClick={() =>
              saveVersion(plan.name.slice(0, 77) + ' 複本', plan.snapshot)
            }
          >
            複製方案
          </button>
          <button onClick={() => download(plan)}>匯出方案</button>
        </>
      )}
      <label>
        匯入配裝方案
        <input
          type="file"
          accept=".json,application/json"
          onChange={async (event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (!file) return;
            try {
              save(parseLoadoutPlan(await file.text(), releases));
            } catch (failure) {
              setStatus('');
              setError(
                failure instanceof Error
                  ? failure.message
                  : '無法匯入配裝方案。',
              );
            }
          }}
        />
      </label>
      {status && <p role="status">{status}</p>}
      {error && <p role="alert">{error}</p>}
    </fieldset>
  );
}
