import { expect, it } from 'vitest';
import {
  reviewArena,
  reviewBase,
  reviewChoices,
  reviewMaximum,
  reviewSets,
} from './tier100-review';

it('preserves level 100 range provenance and role-specific catalogs', () => {
  expect(reviewMaximum('全奇術增傷', 'wrist', 3)).toEqual({
    value: 11.4,
    unit: '%',
    status: 'ESTIMATED',
  });
  expect(reviewMaximum('會心率', 'legs', 1)?.value).toBe(10.4);
  expect(reviewMaximum('會意率', 'legs', 1)?.value).toBe(5.2);
  expect(reviewMaximum('外功穿透', 'sword', 5)?.value).toBe(12.8);
  expect(reviewMaximum('精準率', 'head', 0)?.value).toBe(9.4);
  expect(reviewSets('sword').find((set) => set.name === '時雨')?.value).toBe(
    9.3,
  );
  expect(reviewBase('spear', 'gold')?.stats.maxPhysicalAttack?.value).toBe(175);
  expect(reviewBase('wrist', 'purple')?.stats.physicalDefense?.value).toBe(23);
  expect(reviewChoices('wrist', 5)).toContain('無名劍法・蓄力技增傷');
  expect(reviewChoices('ring', 5)).not.toContain('萬軍破');
  expect(
    reviewArena('ring').find((entry) => entry.id === 'arena-wanjunpo')
      ?.parameters,
  ).toMatchObject({
    purple: { qiDamage: 15 },
    gold: { qiDamage: 20, enduranceRecovery: 20 },
  });
  expect(reviewArena('sword')).toEqual(reviewArena('spear'));
  expect(reviewArena('head')).toHaveLength(3);
  expect(reviewChoices('bow', 5)).toEqual([]);
  expect(reviewSets('archery_ring')).toEqual(reviewSets('bow'));
});
