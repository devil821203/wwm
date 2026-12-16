import { describe, expect, it } from 'vitest';
import {
  applyLoadout,
  openLoadout,
  redoLoadout,
  undoLoadout,
  type LoadoutSnapshot,
} from './loadout-history';

const blank: LoadoutSnapshot = {
  schemaVersion: 1,
  revision: 0,
  characterProfileId: 'draft',
  dataVersion: null,
  slots: {},
};

describe('loadout history', () => {
  it('applies once and increments revisions even when restoring earlier content', () => {
    const original = openLoadout(blank);
    const preview = {
      baseRevision: 0,
      candidate: { ...blank, dataVersion: 'fixture' },
      complete: true,
    };
    const applied = applyLoadout(original, preview);
    if (!applied.ok) throw new Error(applied.reason);
    expect(original.current).toEqual(blank);
    expect(applied.history.current.revision).toBe(1);

    const undone = undoLoadout(applied.history);
    expect(undone.current).toEqual({ ...blank, revision: 2 });
    expect(applyLoadout(undone, preview)).toEqual({
      ok: false,
      reason: 'stale',
    });
    expect(redoLoadout(undone).current).toEqual({
      ...preview.candidate,
      revision: 3,
    });
  });

  it('rejects an incomplete preview or a candidate for another character', () => {
    const history = openLoadout(blank);
    expect(
      applyLoadout(history, {
        baseRevision: 0,
        candidate: blank,
        complete: false,
      }),
    ).toEqual({ ok: false, reason: 'incomplete' });
    expect(
      applyLoadout(history, {
        baseRevision: 0,
        candidate: { ...blank, characterProfileId: 'other' },
        complete: true,
      }),
    ).toEqual({ ok: false, reason: 'stale' });
  });
});
