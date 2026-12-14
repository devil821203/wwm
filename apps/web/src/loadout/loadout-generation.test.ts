import { describe, expect, it } from 'vitest';
import { loadoutSlots } from './loadout-history';
import { previewMaxLoadout } from './loadout-generation';
import { loadoutFixture } from './loadout-fixture';

describe('versioned loadout generation', () => {
  it('generates ten slots without manual affixes, including one matched ranged pair', () => {
    const { blank, context } = loadoutFixture();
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
    const { blank, context } = loadoutFixture();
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
