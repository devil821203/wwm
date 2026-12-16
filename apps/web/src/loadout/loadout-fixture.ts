import { rulesFixture } from '../../../../packages/game-data/src/test/equipment-rules-fixture';
import { testTime } from '../../../../packages/game-data/src/test/fixtures';
import { loadoutSlots, type LoadoutSnapshot } from './loadout-history';
import { loadoutRulesForRelease } from './loadout-generation';

export function loadoutFixture() {
  const { release, definition, cap } = rulesFixture();
  release.version.levelCap = 100;
  release.version.availableLevels.push(100);
  const version = release.version.id;
  release.equipmentSets = [
    {
      id: 'fixture-set',
      gameVersionId: version,
      name: '合成測試套裝',
      verified: true,
      sourceIds: ['synthetic-source'],
      bonuses: [],
    },
  ];
  const affixIds = (release.affixes = Array.from({ length: 5 }, (_, i) => ({
    ...release.affixes[0],
    id: 'affix-' + i,
  })));
  release.affixCaps = affixIds.map((affix, i) => ({
    ...structuredClone(cap),
    id: 'cap-' + i,
    affixId: affix.id,
    quality: 'gold',
  }));
  release.equipment = loadoutSlots.map((slot, index) => {
    const count = index < 8 ? 6 : 0;
    return {
      ...structuredClone(definition),
      id: slot.toLowerCase(),
      slotId: slot.toLowerCase(),
      quality: 'gold',
      loadout: {
        slot,
        equipmentLevel: 100,
        positions: count ? [0, 0, 1, 2, 3, 4].map((i) => [affixIds[i].id]) : [],
        sourceIds: ['synthetic-source'],
        tuningStage: 0,
      },
      requiredLevel: 7,
      baseStats: count ? structuredClone(definition.baseStats) : [],
      setId: 'fixture-set',
      allowedAffixIds: count ? affixIds.map((affix) => affix.id) : [],
      legality: {
        ...definition.legality!,
        minAffixes: count,
        maxAffixes: count,
      },
    };
  });
  const rules = loadoutRulesForRelease(release);
  const blank: LoadoutSnapshot = {
    schemaVersion: 1,
    revision: 0,
    characterProfileId: 'test',
    dataVersion: null,
    slots: {},
  };
  let next = 0;
  return {
    blank,
    context: {
      release,
      rules,
      level: 100,
      allowEstimatedValues: false,
      evaluatedAt: testTime,
      makeId: () => 'test-gear-' + next++,
    },
  };
}
