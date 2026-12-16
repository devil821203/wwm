import { expect, it } from 'vitest';
import {
  exportLoadoutPlan,
  parseLoadoutPlan,
  readLoadoutPlans,
  saveLoadoutPlan,
} from './loadout-plans';
import { loadoutFixture } from './loadout-fixture';
import { previewMaxLoadout } from './loadout-generation';
import { optimizerArchive } from '../../../../packages/optimizer/src/test/fixtures';
import { loadoutFromExistingBuild } from './loadout-existing';

it('keeps independent immutable named versions and validates imported plans', () => {
  const { blank, context } = loadoutFixture();
  const snapshot = previewMaxLoadout(blank, context).candidate;
  let raw: string | null = null;
  const storage = {
    getItem: () => raw,
    setItem: (_key: string, value: string) => {
      raw = value;
    },
  };
  const plan = {
    id: 'plan-a',
    name: '方案',
    createdAt: context.evaluatedAt,
    snapshot,
  };
  saveLoadoutPlan(storage, plan);
  snapshot.slots.head!.locked = true;
  saveLoadoutPlan(storage, { ...plan, id: 'plan-b' });
  const [first, second] = readLoadoutPlans(storage);
  expect(first.snapshot.slots.head?.locked).toBe(false);
  expect(second.snapshot.slots.head?.locked).toBe(true);
  expect(parseLoadoutPlan(exportLoadoutPlan(first))).toEqual(first);
  expect(() => saveLoadoutPlan(storage, first)).toThrow('已有同一份方案');
  expect(readLoadoutPlans(storage)).toHaveLength(2);
});

it('round-trips a versioned legacy slot with a single affix', () => {
  const archive = optimizerArchive();
  const definition = archive.dataReleases[0].equipment.find(
    (item) => item.slotId === 'weapon',
  )!;
  definition.loadout = {
    slot: 'mainWeapon',
    positions: [['attack-affix']],
    tuningStage: 0,
    sourceIds: ['synthetic-source'],
  };
  const { blank } = loadoutFixture();
  const { candidate, unmapped } = loadoutFromExistingBuild(
    blank,
    archive,
    archive.builds[0],
  );
  expect(unmapped).toEqual([]);
  const plan = {
    id: 'legacy-plan',
    name: 'Legacy single affix',
    createdAt: archive.exportedAt,
    snapshot: candidate,
  };
  expect(
    parseLoadoutPlan(exportLoadoutPlan(plan), archive.dataReleases),
  ).toEqual(plan);
});
