import { describe, it, expect } from 'vitest';
import { aggregateStats } from './aggregate.js';
import { damageFixture, recorded } from './test/fixtures.js';
import { GameDataReleaseSchema, resolveArenaEffects } from '@wwm/game-data';
describe('S13 versioned static set bonuses', () => {
  it('adds each reached threshold once and preserves sources without double counting an inclusive panel', () => {
    const f = damageFixture();
    const before = aggregateStats(f).stats.attack.value!;
    f.release.equipmentSets = [
      {
        id: 'synthetic-set',
        gameVersionId: f.release.version.id,
        name: '合成套裝',
        verified: true,
        sourceIds: ['synthetic-source'],
        bonuses: [
          { pieces: 1, stats: [{ statId: 'attack', value: recorded(10) }] },
          { pieces: 2, stats: [{ statId: 'attack', value: recorded(100) }] },
        ],
      },
    ];
    f.release.equipment[0].setId = 'synthetic-set';
    const result = aggregateStats(f);
    expect(result.stats.attack.value).toBe(before + 10);
    expect(
      result.stats.attack.dependencies['set:synthetic-set:1:attack'].value,
    ).toBe(10);
    f.build.panelMode = 'EQUIPMENT_INCLUDED';
    expect(aggregateStats(f).stats.attack.value).toBe(
      f.build.stats.find((s) => s.statId === 'attack')!.value.value,
    );
  });
  it('rejects unknown set effects and invalid references or duplicate thresholds', () => {
    const f = damageFixture();
    f.release.equipment[0].setId = 'missing';
    expect(GameDataReleaseSchema.safeParse(f.release).success).toBe(false);
    f.release.equipmentSets = [
      {
        id: 'missing',
        gameVersionId: f.release.version.id,
        name: 'Unknown',
        verified: false,
        sourceIds: ['synthetic-source'],
        bonuses: [],
      },
    ];
    expect(aggregateStats(f).stats.attack.value).toBeNull();
    const bonus = {
      pieces: 1,
      stats: [{ statId: 'attack', value: recorded(10) }],
    };
    f.release.equipmentSets[0].bonuses = [bonus, bonus];
    expect(GameDataReleaseSchema.safeParse(f.release).success).toBe(false);
  });
});

it('counts archery only as a matching pair and ignores non-set stats', () => {
  const f = damageFixture();
  const before = aggregateStats(f).stats.attack.value!;
  const [original] = f.equipment;
  const bow = {
    ...structuredClone(original),
    id: 'bow-instance',
    slotId: 'bow',
    setId: 'bow-set',
  };
  const ring = {
    ...structuredClone(bow),
    id: 'archery-ring-instance',
    slotId: 'archery_ring',
  };
  f.release.equipmentSets = [
    {
      id: 'bow-set',
      gameVersionId: f.release.version.id,
      name: '弓箭測試套裝',
      group: 'ARCHERY',
      verified: true,
      sourceIds: ['synthetic-source'],
      bonuses: [
        { pieces: 2, stats: [{ statId: 'attack', value: recorded(7) }] },
      ],
    },
  ];
  f.equipment.push(bow, ring);
  f.build.equipmentIds.push(bow.id);
  expect(aggregateStats(f).stats.attack.value).toBe(before);
  f.build.equipmentIds.push(ring.id);
  expect(aggregateStats(f).stats.attack.value).toBe(before + 7);
  bow.baseStats.push({ statId: 'attack', value: recorded(900000) });
  bow.isChengYin = true;
  bow.tuningStage = 42;
  expect(aggregateStats(f).stats.attack.value).toBe(before + 7);
  ring.setId = 'another-set';
  expect(aggregateStats(f).stats.attack.value).toBe(before);
});

it('separates armor from weapon set counts', () => {
  const f = damageFixture();
  const base = f.release.equipment[0];
  const armor = { ...structuredClone(base), id: 'armor-def', slotId: 'head' };
  base.setId = armor.setId = 'mixed-set';
  f.release.equipment.push(armor);
  const item = {
    ...structuredClone(f.equipment[0]),
    id: 'armor-instance',
    definitionId: armor.id,
    slotId: 'head',
  };
  f.equipment.push(item);
  f.build.equipmentIds.push(item.id);
  f.release.equipmentSets = [
    {
      id: 'mixed-set',
      gameVersionId: f.release.version.id,
      name: '混合測試',
      group: 'MAIN_HAND_ACCESSORY',
      verified: true,
      sourceIds: ['synthetic-source'],
      bonuses: [
        { pieces: 2, stats: [{ statId: 'attack', value: recorded(1000) }] },
      ],
    },
  ];
  expect(
    aggregateStats(f).stats.attack.contributions.some(
      (entry) => entry.label === '混合測試 2件',
    ),
  ).toBe(false);
});

it('excludes arena effects in PvE and does not guess duplicate quality priority', () => {
  const purple = { effectId: 'arena-wanjunpo', quality: 'purple' };
  const gold = { ...purple, quality: 'gold' };
  expect(resolveArenaEffects([purple], 'PVE')).toEqual({
    active: [],
    unresolved: [],
  });
  expect(resolveArenaEffects([purple, purple], 'PVP')).toEqual({
    active: [purple],
    unresolved: [],
  });
  expect(resolveArenaEffects([purple, gold], 'PVP')).toEqual({
    active: [],
    unresolved: [purple.effectId],
  });
});
