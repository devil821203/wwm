import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import { generateIdealGear } from '@wwm/game-data';
import { PlayerDatabase, PlayerRepository } from '../player/database';
import { generationFixture } from '../../../../packages/game-data/src/test/generation-fixture';
describe('S12 unified generation storage', () => {
  it('stores generation audit in the same library and restores backup while revalidating', async () => {
    const db = new PlayerDatabase('s12-' + crypto.randomUUID()),
      repo = new PlayerRepository(db);
    const other = new PlayerDatabase('s12-restore-' + crypto.randomUUID()),
      restored = new PlayerRepository(other);
    try {
      const f = generationFixture();
      await db.dataReleases.put(f.release);
      const item = generateIdealGear(f).candidates[0];
      await repo.saveEquipment(item, []);
      const saved = (await repo.snapshot()).equipment[0];
      expect(saved.creationMethod).toBe('GENERATED');
      expect(saved.validation.status).toBe('VALID');
      await restored.importJson(await repo.exportJson());
      expect((await restored.snapshot()).equipment[0].generation).toEqual(
        saved.generation,
      );
      // Current data must win over a stale preview; no cached effective value is trusted.
      const changed = structuredClone(f.release);
      changed.affixCaps[0].maximum = {
        status: 'RECORDED',
        gameVersionId: changed.version.id,
        sourceIds: ['synthetic-source'],
        value: 90,
      };
      await db.dataReleases.put(changed);
      await repo.saveEquipment({ ...item, id: 'new-preview' }, []);
      expect(
        (await repo.snapshot()).equipment.find((e) => e.id === 'new-preview')!
          .affixes[0].effective.value,
      ).toBe(90);
    } finally {
      await db.delete();
      await other.delete();
    }
  });
});

it('round-trips a MAX preview with a missing lower bound as unverified', async () => {
  const db = new PlayerDatabase('max-preview-' + crypto.randomUUID());
  const restoredDb = new PlayerDatabase('max-restore-' + crypto.randomUUID());
  const repository = new PlayerRepository(db);
  const restored = new PlayerRepository(restoredDb);
  try {
    const request = generationFixture();
    request.mode = 'PERFECT_LEGAL';
    request.affixes = [];
    delete request.release.affixCaps[0].minimum;
    const maximum = request.release.affixCaps[0].maximum;
    if (maximum.status !== 'RECORDED')
      throw new Error('Missing fixture maximum');
    maximum.value = 84.08;
    await db.dataReleases.put(request.release);

    const preview = generateIdealGear(request);
    expect((await repository.snapshot()).equipment).toEqual([]);
    const candidate = preview.candidates[0];
    await repository.saveEquipment(candidate, []);
    await restored.importJson(await repository.exportJson());

    const [item] = (await restored.snapshot()).equipment;
    expect(item.id).toBe(candidate.id);
    expect(item.validation.status).toBe('UNVERIFIED');
    expect(item.affixes[0].effective).toEqual(maximum);
  } finally {
    await db.delete();
    await restoredDb.delete();
  }
});
