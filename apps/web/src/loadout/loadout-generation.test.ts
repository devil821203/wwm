import { describe, expect, it } from 'vitest';
import { rulesFixture } from '../../../../packages/game-data/src/test/equipment-rules-fixture';
import { testTime } from '../../../../packages/game-data/src/test/fixtures';
import { loadoutSlots, type LoadoutSnapshot } from './loadout-history';
import { previewMaxLoadout } from './loadout-generation';

function fixture() {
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
  }));
  release.equipment = loadoutSlots.map((slot, index) => {
    const count = index < 8 ? 6 : 0;
    return {
      ...structuredClone(definition),
      id: slot.toLowerCase(),
      slotId: slot.toLowerCase(),
      requiredLevel: 100,
      setId: 'fixture-set',
      allowedAffixIds: count ? affixIds.map((affix) => affix.id) : [],
      legality: {
        ...definition.legality!,
        minAffixes: count,
        maxAffixes: count,
      },
    };
  });
  const rules = Object.fromEntries(
    loadoutSlots.map((slot, index) => [
      slot,
      [
        {
          definitionId: slot.toLowerCase(),
          tuningStage: 0,
          positions:
            index < 8 ? [0, 0, 1, 2, 3, 4].map((i) => [affixIds[i].id]) : [],
          sourceIds: ['synthetic-source'],
        },
      ],
    ]),
  );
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

describe('versioned loadout generation', () => {
  it('generates ten slots without manual affixes, including one matched ranged pair', () => {
    const { blank, context } = fixture();
    const preview = previewMaxLoadout(blank, context);
    expect(preview.diagnostics).toEqual([]);
    expect(preview.complete).toBe(true);
    expect(blank.slots).toEqual({});
    expect(
      Object.values(preview.candidate.slots).map(
        (entry) => entry.equipment.affixes.length,
      ),
    ).toEqual([6, 6, 6, 6, 6, 6, 6, 6, 0, 0]);
    expect(preview.candidate.slots.bow?.equipment.setId).toBe(
      preview.candidate.slots.archeryJade?.equipment.setId,
    );
    const weapon = preview.candidate.slots.mainWeapon!;
    expect(weapon.equipment.affixes[0].affixId).toBe(
      weapon.equipment.affixes[1].affixId,
    );

    weapon.lockedPositions = [1];
    preview.candidate.slots.bow!.locked = true;
    const again = previewMaxLoadout(preview.candidate, context);
    expect(again.complete).toBe(true);
    expect(again.candidate.slots.mainWeapon).toEqual(weapon);
    expect(again.candidate.slots.bow).toEqual(preview.candidate.slots.bow);
  });

  it('reports affected slots when a required cap or ranged match is missing', () => {
    const { blank, context } = fixture();
    context.release.affixCaps.pop();
    delete context.rules.archeryJade;
    const preview = previewMaxLoadout(blank, context);
    expect(preview.complete).toBe(false);
    expect(preview.diagnostics.map((entry) => entry.slot)).toEqual(
      loadoutSlots,
    );
    expect(preview.candidate.slots).toEqual({});
  });
});
