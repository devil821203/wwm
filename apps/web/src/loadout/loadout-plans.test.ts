import { expect, it } from 'vitest';
import {
  exportLoadoutPlan,
  parseLoadoutPlan,
  readLoadoutPlans,
  saveLoadoutPlan,
} from './loadout-plans';
import { loadoutFixture } from './loadout-fixture';
import { previewMaxLoadout } from './loadout-generation';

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
