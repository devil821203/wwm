import { decodeTrainingTheory } from './loadout-training';
import { EquipmentInstanceSchema } from '@wwm/game-data';
import { loadoutSlots, type LoadoutSnapshot } from './loadout-history';

type DraftStorage = Pick<Storage, 'getItem' | 'setItem'>;

const storageKey = 'wwm.loadout-draft';

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function decodeLoadoutSnapshot(value: unknown): LoadoutSnapshot {
  if (
    !record(value) ||
    value.schemaVersion !== 1 ||
    typeof value.revision !== 'number' ||
    !Number.isSafeInteger(value.revision) ||
    value.revision < 0 ||
    typeof value.characterProfileId !== 'string' ||
    !value.characterProfileId ||
    !(value.dataVersion === null || typeof value.dataVersion === 'string') ||
    !record(value.slots)
  ) {
    throw new Error('草稿版本或內容無法辨識');
  }

  if (
    Object.keys(value.slots).some(
      (key) => !loadoutSlots.some((slot) => slot === key),
    )
  )
    throw new Error('未知部位，保留原始草稿');
  const slots: LoadoutSnapshot['slots'] = {};
  for (const slot of loadoutSlots) {
    const raw = value.slots[slot];
    if (raw === undefined) continue;
    if (
      !record(raw) ||
      typeof raw.locked !== 'boolean' ||
      typeof raw.setLocked !== 'boolean' ||
      !Array.isArray(raw.lockedPositions)
    ) {
      throw new Error('草稿部位設定無法辨識');
    }
    const checked = EquipmentInstanceSchema.safeParse(raw.equipment);
    if (!checked.success) throw new Error('草稿裝備資料無法辨識');
    const lockedPositions = new Set<number>();
    for (const position of raw.lockedPositions as unknown[]) {
      if (
        typeof position !== 'number' ||
        !Number.isInteger(position) ||
        position < 1 ||
        position > checked.data.affixes.length
      ) {
        throw new Error('草稿詞條鎖定位置無法辨識');
      }
      lockedPositions.add(position);
    }
    slots[slot] = {
      ...raw,
      equipment: checked.data,
      locked: raw.locked,
      setLocked: raw.setLocked,
      lockedPositions: [...lockedPositions],
    };
  }

  return {
    ...value,
    schemaVersion: 1,
    revision: value.revision,
    characterProfileId: value.characterProfileId,
    dataVersion: value.dataVersion,
    ...(value.training === undefined
      ? {}
      : { training: decodeTrainingTheory(value.training) }),
    slots,
  };
}

export function readLoadoutDraft(
  storage: DraftStorage,
): LoadoutSnapshot | null {
  const raw = storage.getItem(storageKey);
  return raw === null
    ? null
    : decodeLoadoutSnapshot(JSON.parse(raw) as unknown);
}

export function writeLoadoutDraft(
  storage: DraftStorage,
  snapshot: LoadoutSnapshot,
) {
  storage.setItem(storageKey, JSON.stringify(snapshot));
}
