import { expect, it, vi } from 'vitest';
import { readLoadoutDraft, writeLoadoutDraft } from './loadout-draft';
import { equipmentFixture } from '../../../../packages/game-data/src/test/fixtures';
import type { LoadoutSnapshot } from './loadout-history';

it('round-trips revision, gear identity and locks in an independent draft', () => {
  let saved: string | null = null;
  const storage = {
    getItem: () => saved,
    setItem: (_key: string, raw: string) => {
      saved = raw;
    },
  };
  expect(readLoadoutDraft(storage)).toBeNull();
  const equipment = equipmentFixture();
  const snapshot: LoadoutSnapshot = {
    schemaVersion: 1,
    revision: 4,
    characterProfileId: 'player',
    dataVersion: equipment.gameVersionId,
    slots: {
      head: { equipment, locked: true, setLocked: false, lockedPositions: [1] },
    },
  };
  writeLoadoutDraft(storage, snapshot);
  expect(readLoadoutDraft(storage)).toEqual(snapshot);
});

it('reports unsupported drafts without replacing their saved contents', () => {
  const storage = {
    getItem: () => '{"schemaVersion":2}',
    setItem: vi.fn(),
  };
  expect(() => readLoadoutDraft(storage)).toThrow('草稿版本或內容無法辨識');
  expect(storage.setItem).not.toHaveBeenCalled();
});
