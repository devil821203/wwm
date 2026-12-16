import { expect, it } from 'vitest';
import { optimizerArchive } from '../../../../packages/optimizer/src/test/fixtures';
import { loadoutFixture } from './loadout-fixture';
import { loadoutFromExistingBuild } from './loadout-existing';

it('reserves the saved main hand and keeps legacy ranged IDs and evidence', () => {
  const archive = optimizerArchive();
  const { blank } = loadoutFixture();
  const build = archive.builds[0];
  const main = archive.equipment.find((item) => item.id === 'weapon-1')!;
  const off = archive.equipment.find((item) => item.id === 'weapon-0')!;
  const jade = {
    ...off,
    id: 'legacy-jade',
    slotId: 'archery_ring',
    evidenceIds: ['jade-evidence'],
  };
  archive.equipment.push(jade);
  build.equipmentIds = [off.id, main.id, jade.id];
  build.weaponHands = { [main.id]: 'MAIN' };
  blank.slots.mainWeapon = {
    equipment: { ...main, name: 'Old draft name' },
    locked: true,
    setLocked: false,
    lockedPositions: [1],
  };

  const { candidate, unmapped } = loadoutFromExistingBuild(
    blank,
    archive,
    build,
  );
  expect(unmapped).toEqual([]);
  expect(candidate.slots.mainWeapon).toMatchObject({
    equipment: main,
    locked: true,
    lockedPositions: [1],
  });
  expect(candidate.slots.offWeapon?.equipment).toEqual(off);
  expect(candidate.slots.archeryJade?.equipment).toEqual(jade);
  expect(blank.slots.mainWeapon.equipment.name).toBe('Old draft name');

  jade.gameVersionId = 'unrelated-version';
  expect(loadoutFromExistingBuild(blank, archive, build).unmapped).toEqual([
    jade.name,
  ]);
});
