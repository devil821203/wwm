import { review100 } from './review-100';
import { useState } from 'react';
import { optimizationSlot } from '@wwm/optimizer';
import type { PlayerArchive } from '@wwm/game-data';
import { OptimizationPanel } from '../optimization/OptimizationWorkspace';
import { loadoutSlots, type LoadoutSnapshot } from './loadout-history';

export function LoadoutOptimization({
  archive,
  snapshot,
  onPreview,
}: {
  archive: PlayerArchive;
  snapshot: LoadoutSnapshot;
  onPreview: (snapshot: LoadoutSnapshot) => void;
}) {
  const [buildId, setBuildId] = useState('');
  const build = archive.builds.find((item) => item.id === buildId);
  const character = archive.characters.find(
    (item) => item.id === build?.characterId,
  );
  const release = archive.dataReleases.find(
    (item) => item.version.id === character?.gameVersionId,
  );
  const equipment = new Map(archive.equipment.map((item) => [item.id, item]));
  const fixedLocks: Record<string, string> = {};
  const ids: string[] = [];
  let incompatible = snapshot.dataVersion === review100.version.id;
  for (const slot of loadoutSlots) {
    const entry = snapshot.slots[slot];
    if (!entry) continue;
    const item = entry.equipment;
    if (
      item.gameVersionId === review100.version.id ||
      optimizationSlot(item, release, true) !== slot ||
      item.gameVersionId !== release?.version.id
    ) {
      incompatible = true;
    }
    equipment.set(item.id, item);
    ids.push(item.id);
    if (entry.locked || entry.setLocked || entry.lockedPositions.length)
      fixedLocks[slot] = item.id;
  }

  const scoped =
    !build ||
    !release ||
    !character ||
    !build.rotation ||
    incompatible ||
    build.panelMode !== 'BASE_ONLY' ||
    build.recordedPanel?.length ||
    build.recordedInnerWays?.length
      ? undefined
      : {
          ...archive,
          equipment: [...equipment.values()].filter(
            (item) => item.gameVersionId === release.version.id,
          ),
          builds: archive.builds.map((item) =>
            item.id === build.id ? { ...item, equipmentIds: ids } : item,
          ),
        };

  return (
    <section className="panel" aria-label="配裝 DPS 搜尋">
      <h2>配裝 DPS 搜尋</h2>
      <label>
        搜尋情境配置
        <select
          value={buildId}
          onChange={(event) => setBuildId(event.target.value)}
        >
          <option value="">選擇固定角色與循環</option>
          {archive.builds.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </label>
      {!scoped && (
        <p>
          DPS
          無法計算：請選擇同版本裸裝面板及已保存的循環，並確認草稿裝備具有對應位置規則。
        </p>
      )}
      {scoped && (
        <OptimizationPanel
          key={JSON.stringify([buildId, snapshot.revision, scoped])}
          archive={scoped}
          buildId={buildId}
          loadout={{
            fixedLocks,
            onPreview: (ranked) => {
              const slots: LoadoutSnapshot['slots'] = {};
              for (const id of ranked) {
                const item = equipment.get(id);
                if (!item) return;
                const slot = optimizationSlot(item, release, true);
                if (
                  !slot ||
                  !loadoutSlots.includes(slot as (typeof loadoutSlots)[number])
                )
                  return;
                const key = slot as (typeof loadoutSlots)[number];
                const old = snapshot.slots[key];
                slots[key] =
                  old?.equipment.id === id
                    ? old
                    : {
                        equipment: item,
                        locked: false,
                        setLocked: false,
                        lockedPositions: [],
                      };
              }
              if (
                Object.entries(fixedLocks).some(
                  ([key, id]) =>
                    slots[key as keyof typeof slots]?.equipment.id !== id,
                )
              )
                return;
              onPreview({
                ...snapshot,
                slots,
                dataVersion: release!.version.id,
              });
            },
          }}
        />
      )}
    </section>
  );
}
