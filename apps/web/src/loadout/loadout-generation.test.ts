import { describe, expect, it } from 'vitest';
import { loadoutSlots } from './loadout-history';
import {
  previewGeneratedLoadout,
  previewMaxLoadout,
} from './loadout-generation';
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

it('keeps inherited, ratio and seeded range generation separate from ordinary MAX', () => {
  const { blank, context } = loadoutFixture();
  const cap = context.release.affixCaps[0];
  const amount = (result: ReturnType<typeof previewGeneratedLoadout>) =>
    result.candidate.slots.mainWeapon?.equipment.affixes[0].effective.value;

  cap.chengYinValue = {
    gameVersionId: context.release.version.id,
    status: 'RECORDED',
    value: 93,
    sourceIds: ['synthetic-source'],
  };
  const inherited = previewGeneratedLoadout(blank, {
    ...context,
    allowEstimatedValues: true,
    strategy: { mode: 'inherit' },
  });
  expect(inherited.complete).toBe(true);
  expect(amount(inherited)).toBe(93);
  expect(amount(previewMaxLoadout(blank, context))).toBe(100);

  const ratio = previewGeneratedLoadout(blank, {
    ...context,
    strategy: { mode: 'ratio', ratio: 0.85 },
  });
  expect(ratio.complete).toBe(true);
  expect(amount(ratio)).toBe(85);

  const random = {
    ...context,
    strategy: { mode: 'random' as const, seed: 42 },
  };
  const sampled = previewGeneratedLoadout(blank, random);
  expect(sampled.complete).toBe(true);
  expect(amount(sampled)).toBe(amount(previewGeneratedLoadout(blank, random)));
  expect(amount(sampled)).toBeGreaterThanOrEqual(0);
  expect(amount(sampled)).toBeLessThanOrEqual(100);
  delete cap.minimum;
  expect(previewGeneratedLoadout(blank, random).complete).toBe(false);
  expect(previewMaxLoadout(blank, context).complete).toBe(true);
});

it('resolves per-position estimates only when allowed and preserves their source', () => {
  const { context, blank } = loadoutFixture();
  context.release.affixCaps[0].maximum = {
    status: 'ESTIMATED',
    value: 96,
    gameVersionId: context.release.version.id,
    estimatedAt: context.evaluatedAt,
    formulaId: 'synthetic-formula',
    modelVersion: 'fixture-model',
    inputs: { anchor: 100 },
    sourceIds: ['synthetic-source'],
  };
  const unavailable = previewMaxLoadout(blank, context);
  expect(unavailable.complete).toBe(false);
  const estimated = previewMaxLoadout(blank, {
    ...context,
    allowEstimatedValues: true,
  });
  expect(estimated.complete).toBe(true);
  expect(
    estimated.candidate.slots.head?.equipment.affixes[0].effective,
  ).toMatchObject({
    status: 'ESTIMATED',
    value: 96,
    sourceIds: ['synthetic-source'],
    formulaId: 'synthetic-formula',
  });
});

it('generates a requested empty slot without modifying unrelated slots', () => {
  const { context, blank } = loadoutFixture();
  const preview = previewGeneratedLoadout(blank, {
    ...context,
    targetSlots: ['head'],
  });
  expect(preview.complete).toBe(true);
  expect(Object.keys(preview.candidate.slots)).toEqual(['head']);
  expect(blank.slots).toEqual({});
});

it('retains the original source timestamp when rechecking an unchanged locked estimate', () => {
  const { blank, context } = loadoutFixture();
  const first = previewGeneratedLoadout(blank, {
    ...context,
    strategy: { mode: 'inherit' },
    allowEstimatedValues: true,
  });
  expect(first.complete).toBe(true);
  const entry = first.candidate.slots.head!;
  entry.lockedPositions = [1];
  const replay = previewGeneratedLoadout(first.candidate, {
    ...context,
    evaluatedAt: '2026-12-15T00:00:00Z',
    strategy: { mode: 'inherit' },
    allowEstimatedValues: true,
    targetSlots: ['head'],
  });
  expect(replay.complete).toBe(true);
  expect(replay.candidate.slots.head?.equipment.affixes[0]).toEqual(
    entry.equipment.affixes[0],
  );
});
