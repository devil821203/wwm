import { expect, it } from 'vitest';
import { loadoutFixture } from './loadout-fixture';
import { previewMaxLoadout } from './loadout-generation';
import { previewSetChanges } from './loadout-sets';

it('changes a selected set while preserving affixes and blocks locked or unmatched paired items', () => {
  const { context, blank } = loadoutFixture();
  const draft = previewMaxLoadout(blank, context).candidate;
  const release = context.release;
  release.equipmentSets!.push({
    ...release.equipmentSets![0],
    id: 'alternate-set',
  });
  for (const role of ['head', 'bow'] as const) {
    const def = release.equipment.find((item) => item.loadout?.slot === role)!;
    release.equipment.push({
      ...def,
      id: role + '-alternate',
      setId: 'alternate-set',
    });
  }
  const original = draft.slots.head!.equipment;
  const preview = previewSetChanges(
    draft,
    ['head'],
    'alternate-set',
    release,
    context.evaluatedAt,
  );
  expect(preview.complete).toBe(true);
  const changed = preview.candidate.slots.head!.equipment;
  expect(changed.setId).toBe('alternate-set');
  expect(changed.id).toBe(original.id);
  expect(changed.affixes).toEqual(original.affixes);
  expect(original.setId).toBe('fixture-set');

  draft.slots.head!.setLocked = true;
  expect(
    previewSetChanges(
      draft,
      ['head'],
      'alternate-set',
      release,
      context.evaluatedAt,
    ).complete,
  ).toBe(false);
  const paired = previewSetChanges(
    draft,
    ['bow'],
    'alternate-set',
    release,
    context.evaluatedAt,
  );
  expect(paired.complete).toBe(false);
  expect(paired.diagnostics).toEqual([
    { slot: 'archeryJade', severity: 'error', message: expect.any(String) },
  ]);
});
